// Sidebar page: 3D view and editor.

import { defineElement } from "./define.ts";
import { formatImperial, lengthUnit, parseLength, unitLabel } from "./units.ts";
import { css, html, LitElement, nothing, unsafeCSS, type PropertyValues, type TemplateResult } from "lit";
import { keyed } from "lit/directives/keyed.js";
import { uiIcon } from "./ui-icons.ts";
import { COMPACT_MAX_PX, isPhoneWidth, linkedRoom, PHONE_MEDIA, phoneLink, SHORT_MEDIA } from "./phone.ts";
import { BuildingController, type PlanChange } from "./building-controller.ts";
import { loadEditor, loadExtensionsPage } from "./load-editor.ts";
import { loadSettings } from "./load-settings.ts";
import { extensionAnchor } from "./settings/extension-anchor.ts";
import { loadLocate } from "./load-locate.ts";
import { loadView, readyView } from "./load-view.ts";
import { preload3d } from "./load3d.ts";
import type { BarContext, BarSheet, BarView, Fp3dViewBar } from "./components/view-bar.ts";
import { loadHomeSwitcher, loadMirrorPage, loadRoomPanel, loadStylesDialog, loadViewBar, loadViewPanel } from "./load-parts.ts";
import { need } from "./lazy-part.ts";
import { keyFor } from "./key-for.ts";
import { mirrorId } from "./mirror-link.ts";
import { setTimeFormat } from "./time-format.ts";
import { formatDateTime, timeStyleOf } from "./time-text.ts";
import { formatNumber, languageReady, loadLanguage, markLanguage, setChosenLanguage, translate, uiLanguage, type I18nKey } from "./i18n.ts";
import type { Building, StartView } from "./model.ts";
import type { SearchItem } from "./search.ts";
import type { NowTarget } from "./now.ts";
import { barRowCount, roomGroups, type RoomGroup } from "./room-groups.ts";
import { controls, tokens } from "./styles.ts";
import type { RoomTv } from "./components/room-panel.ts";
import type { HomeAssistant } from "./types.ts";
import type { MarkerMode } from "./components/view3d.ts";
import type { ViewContext } from "./settings/view-settings.ts";
import { heatModeOf, type HeatMode } from "./heat-modes.ts";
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
import { confirmEntities, defaultHeight, entityName, kindOf } from "./devices.ts";
import { canLift, startFloorOf, zonesOf, type LampMount } from "./model.ts";
import { mountBase } from "./packs.ts";
import { labOn } from "./features.ts";
import { mountLocateLab } from "./locate-lab.ts";
import { directorOnHere } from "./director.ts";
import { loadVoice, micProbeDone, screenName, voiceOnHere } from "./load-voice.ts";
import type { ClockPos } from "./card-config.ts";
import { clockLookOf, type ClockLook } from "./clock.ts";
import { TimeTravel } from "./load-timetravel.ts";
import { IdleClock, tabletIdleSeconds, tabletMode } from "./kiosk.ts";
import type { SunHeight } from "./sun-path.ts";
import type { HistorySpec } from "./timetravel/types.ts";
import type { FloorStack, Quality, WallMode } from "./viewer/viewer3d.ts";
import { UndoHistory } from "./undo-history.ts";
import { showsDemo, withDemo } from "./demo.ts";
import { forwardHass, HASS_CHILDREN, HassWatch } from "./hass-watch.ts";
import { loadSampleHome } from "./api.ts";
import { tell } from "./ask.ts";
import { addLinkAfterReload, dropAddLink, takeAddLink } from "./pack-link.ts";
import { guardImport } from "./guard-import.ts";
import { announce, lookAnnouncement, viewChange, type ViewSpot } from "./announce.ts";
import { savedSolo, saveSolo, viewRooms } from "./phone-solo.ts";
import { BackLayers, navFollowAddress, navHost, navPage } from "./back-stack.ts";
import { DISPLAY_HIDDEN_KEY, hiddenText, parseHidden, SHOW_FURNITURE_KEY, type ObjectType } from "./display-pref.ts";

type Mode = "view" | "editor" | "extensions" | "settings";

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
const prefs = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(`home3d.${key}`);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(`home3d.${key}`, value);
    } catch {
      // storage unavailable (private mode): the choice just is not remembered
    }
  },
};

export class Floorplan3dPanel extends LitElement {
  static properties = {
    hass: { attribute: false },
    narrow: { type: Boolean },
    route: { attribute: false },
    panel: { attribute: false },
    _mode: { state: true },
    _viewOpen: { state: true },
    _stylesOpen: { state: true },
    _extFocus: { state: true },
    _editorReady: { state: true },
    _editorError: { state: true },
    _floorId: { state: true },
    _roomId: { state: true },
    _shutRoom: { state: true },
    _walking: { state: true },
    _wallMode: { state: true },
    _explode: { state: true },
    _plan2d: { state: true },
    _keepRoof: { state: true },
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
    _controlsRight: { state: true },
    _keepView: { state: true },
    _floorPics: { state: true },
    _angleLock: { state: true },
    _windowSpill: { state: true },
    _sunHeight: { state: true },
    _clockWeather: { state: true },
    _navButtons: { state: true },
    _trail: { state: true },
    _cameraWall: { state: true },
    _clean: { state: true },
    _solo: { state: true },
    _barSheet: { state: true },
    _noticesHidden: { state: true },
    _accent: { state: true },
    _weather: { state: true },
    _flows: { state: true },
    _holos: { state: true },
    _cards: { state: true },
    _doorPins: { state: true },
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
    _settingsError: { state: true },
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
  /** The View panel on the 3D view is open (#247): one panel for the look and what the 3D shows. */
  private declare _viewOpen: boolean;
  /** The styles dialog (#441) is open over the 3D view. */
  private declare _stylesOpen: boolean;
  /** The card of the Extensions tab to scroll to and light up (a Settings search hit, #302); null: none. */
  private declare _extFocus: string | null;
  /** The editor bundle is loaded (it is fetched the first time the editor opens). */
  private declare _editorReady: boolean;
  /** Why the editor bundle failed to load (shown on its tabs instead of "Loading …"; opening a tab again retries). */
  private declare _editorError: string | null;
  private declare _floorId: string | null;
  private declare _roomId: string | null;
  /** The room whose panel was closed with its X (#354): the room stays selected and in view, only the panel goes. */
  private declare _shutRoom: string | null;
  /** A walk is on: the room's panel stays away until it ends. */
  private declare _walking: boolean;
  private declare _wallMode: WallMode;
  private declare _explode: boolean;
  /** The read-only 2D plan (#41) instead of the 3D view; remembered per browser, "?view=2d" in the address opens it. */
  private declare _plan2d: boolean;
  private declare _keepRoof: boolean;
  private declare _quality: Quality;
  /** Performance display (per device; also switched on by ?fp3d_stats in the URL). */
  private declare _stats: boolean;
  private declare _markers: MarkerMode;
  /** How large the device symbols are (this device). */
  private declare _pinSize: "small" | "normal" | "large";
  private declare _heat: HeatMode;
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
  private declare _controlsRight: boolean;
  private declare _keepView: boolean;
  /** The floor pictures beside the 3D view (#250: a switch in Settings › Screen and controls, off by default). */
  private declare _floorPics: boolean;
  /** 3D lock on this device: the angle stays fixed. */
  private declare _angleLock: boolean;
  private declare _windowSpill: boolean;
  private declare _sunHeight: SunHeight;
  private declare _clockWeather: boolean;
  private declare _navButtons: boolean;
  /** Motion trail of the last half hour in 3D. */
  private declare _trail: boolean;
  private declare _cameraWall: boolean;
  /** Clean view (the eye): only the stage, remembered on this device. */
  private declare _clean: boolean;
  /** "Room on its own" (#500): an open room stands alone in the picture; chosen per device. */
  private declare _solo: boolean;
  /**
   * A notification's link (#494): ?view=now opens the list "What's going on?"; ?room= / ?show= open a room or fly to a
   * device once the plan and the view are there.
   */
  private readonly link = phoneLink(typeof location === "undefined" ? "" : location.search);
  private linkFollowed = !this.link;
  /** What the view bar has open (#754): its panel, the list, the blinds, or the house check. */
  private declare _barSheet: BarSheet;
  /** The notices (update, save failed …) the person put away (#249): their badge on the save line brings them back. */
  private declare _noticesHidden: string;
  /** Accent colour of the user's choice ("#rrggbb"), null for the stock cyan; remembered on this device. */
  private declare _accent: string | null;
  /** Weather outside the house in 3D. */
  private declare _weather: boolean;
  /** Power flow lines and hologram cards (#315): View panel switches, read from this device's preferences. */
  private declare _flows: boolean;
  private declare _holos: boolean;
  /** The floating cards of the 3D view, for the Cards button (#671): how many, how many closed, its list open. */
  private declare _cards: { total: number; hidden: number; open: boolean };
  private declare _doorPins: boolean;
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
  private declare _settingsError: string | null;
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


  constructor() {
    super();
    this.narrow = false;
    this._mode = "view";
    this._cards = { total: 0, hidden: 0, open: false };
    this._viewOpen = false;
    this._stylesOpen = false;
    this._extFocus = null;
    this._editorReady = !!customElements.get("fp3d-editor");
    this._editorError = null;
    this._floorId = null;
    this._roomId = null;
    this._shutRoom = null;
    this._walking = false;
    this._barSheet = null;
    this.readPrefs();
    this._furnish = false;
    this._selFurniture = null;
    this._selDevice = null;
    this._cameraWall = false;
    this._micProbe = false;
    this._tablet = false;
    this._noticesHidden = "";
    this._settingsReady = !!customElements.get("fp3d-settings-page");
    this._settingsError = null;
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
    this._explode = prefs.get("explode") !== "0";
    const asked = new URLSearchParams(location.search).get("view");
    this._plan2d = asked === "2d" || (asked !== "3d" && prefs.get("plan2d") === "1");
    this._keepRoof = prefs.get("roof") === "1";
    const quality = prefs.get("quality");
    this._quality = quality === "low" || quality === "high" ? quality : "auto";
    this._stats = prefs.get("stats") === "1" || new URLSearchParams(location.search).has("fp3d_stats");
    const markers = prefs.get("markers");
    this._markers = markers === "none" || markers === "all" || markers === "room" || markers === "important" ? markers : "auto";
    const pinSize = prefs.get("pinSize");
    this._pinSize = pinSize === "small" || pinSize === "large" ? pinSize : "normal";
    const heat = prefs.get("heat");
    this._heat = heatModeOf(heat) ?? "none";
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
    this._controlsRight = prefs.get("controls") === "right";
    this._keepView = prefs.get("keep_view") === "1";
    this._floorPics = prefs.get("floor_pictures") === "1";
    this._solo = savedSolo() === true;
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
    this.tt.session?.setLive(hass);
  }

  /** The hass the 3D view gets: the replayed past while travelling in time, a demo home's states over the live ones. */
  private viewHass(hass: HomeAssistant, b: Building | null | undefined): HomeAssistant {
    return withDemo(this.tt.hass(hass), b);
  }

  protected willUpdate(changed: PropertyValues): void {
    // another room (or none): its panel opens again (#354)
    if (changed.has("_roomId") && this._shutRoom !== this._roomId) this._shutRoom = null;
    if (changed.has("hass") && this.rawHass && !this.mirror) this.takeHass(this.rawHass);
    // a language other than English: its texts are loaded first, then everything renders
    if (changed.has("hass") && this.hass && !languageReady(this.hass.language)) void loadLanguage(this.hass.language, this.hass).then(() => this.requestUpdate());
    if (this.mirror) return;
    const b = this.data.building;
    this.followTablet(b);
    // someone not (or no longer) on the editors list has no home switcher to leave a remembered home with (#160)
    if (b && !this.data.canEdit && this.data.home !== undefined) this.openHome(undefined);
    if (b !== this.seenBuilding) this.dropStaleSelection(b);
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
      this._viewOpen = false;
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
    this._viewOpen = false;
    this._cameraWall = false;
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
    this._editorError = null;
    // each page is an entry of the history (#322): what is open over this one stays in its entry, Back opens it again
    if (how !== "none") navPage(this.pageNow(mode), how === "push");
    this._viewOpen = false;
    this.setStylesOpen(false);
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

  /**
   * The Settings page's way to a bin's kerb spot (#226): the editor with the first bin selected, where "Set kerb spot"
   * is at the top of its panel. Without a bin it is the editor alone (add one from the Household items).
   */
  private openBinKerb(): void {
    const bin = this.data.building?.floors.flatMap((f) => f.furniture).find((m) => m.type === "waste_bin");
    this.setMode("editor");
    if (!bin) return;
    void loadEditor().then(async () => {
      this._editorReady = true;
      await this.updateComplete;
      const ed = this.renderRoot.querySelector<HTMLElement & { goToFurniture(id: string): boolean; updateComplete: Promise<unknown> }>("fp3d-editor");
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

  private onRoomTap(e: CustomEvent<{ floorId: string; roomId: string | null }>): void {
    const { floorId, roomId } = e.detail;
    // in the house view (or on another floor) a tap first opens the whole floor; rooms come next
    if ((this.data.building?.floors.length ?? 0) > 1 && floorId && this._floorId !== floorId) {
      this._floorId = floorId;
      this._roomId = null;
      return;
    }
    if (!roomId) return;
    // the room whose panel was closed (#354): a tap opens its panel again
    if (roomId === this._roomId && this._shutRoom === roomId) {
      this._shutRoom = null;
      return;
    }
    this._roomId = roomId === this._roomId ? null : roomId;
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
    if (room) {
      this._floorId = room.floorId;
      this._roomId = room.roomId;
      this._shutRoom = null;
    }
    // the device's place is known once the view has gone through its devices
    const show = link.show;
    if (show) setTimeout(() => this.view3d()?.showNow({ entity: show }), 1200);
  }

  /** The view bar, once its code is there. */
  private viewBar(): Fp3dViewBar | null {
    const bar = this.renderRoot?.querySelector<Fp3dViewBar>("fp3d-view-bar");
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
    this.setViewOpen(false);
    try {
      await (await guardImport(import("./components/open-share.ts"))).openShare(view, (k, v) => this.t(k as I18nKey, v));
    } catch (err) {
      await tell(this.t("share_failed", { error: String((err as Error)?.message ?? err) }), { ok: this.t("ask_ok") });
    } finally {
      this.sharing = false;
    }
  }

  private get roomPanelShown(): boolean {
    return !!this._roomId && this._shutRoom !== this._roomId && !this._walking;
  }

  private setPlan2d(on: boolean): void {
    this._plan2d = on;
    prefs.set("plan2d", on ? "1" : "0");
  }

  /**
   * A row of the View panel changed (#247): it wrote this device's preference where the Settings page does, so the
   * panel reads its preferences again; a new appearance is announced. The panel stays open (it is not a menu).
   */
  private onViewChange(e: CustomEvent<{ id: string }>): void {
    const before = this._theme;
    this.readPrefs();
    if (e.detail?.id === "theme" && before !== this._theme) announce(lookAnnouncement(before, this._theme, (k, v) => this.t(k as I18nKey, v)));
  }

  /** Opens or closes the View panel; closing puts the focus back on the view bar, whose panel "More" led there. */
  private setViewOpen(open: boolean, refocus = false): void {
    this._viewOpen = open;
    if (open) this.view3d()?.closeWindows();
    if (!open && refocus) void this.updateComplete.then(() => this.viewBar()?.focusMain());
  }

  /** Opens or closes the styles dialog (#441); closing puts the screen's own style back in the house. */
  private setStylesOpen(open: boolean): void {
    if (open === this._stylesOpen) return;
    this._stylesOpen = open;
    if (open) this.view3d()?.closeWindows();
    if (!open) (this.renderRoot?.querySelector("fp3d-view3d") as (HTMLElement & { previewStyle?(s: unknown): void }) | null)?.previewStyle?.(null);
  }

  /** Some device of the home is a camera: the Cameras button (the camera wall, #266) is there. */
  private hasCameras(b: Building): boolean {
    return b.floors.some((f) => f.placements.some((p) => kindOf(p.entity_id) === "camera"));
  }

  /** Where the 3D view is, for what the View panel offers (as the Show menu did). */
  private viewContext(b: Building): ViewContext {
    return { floors: b.floors.length, floorOpen: !!this._floorId, roof: b.settings.roof.type !== "none", plan2d: this._plan2d, kiosk: this._tablet, vacuums: !!b.settings.vacuum_maps?.length, admin: meshAllowed(this.hass) };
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
    return readyView(this.renderRoot) as (HTMLElement & { resetView(): void; closeWindows(): void; endWalk(): boolean; lookThrough(entityId: string): void; historyEntities(): HistorySpec; currentView(): StartView | null; roomSheets(roomId: string): { id: string; icon: string; title: string }[]; roomTvs(hass: HomeAssistant, roomId: string): RoomTv[]; openTv(id: string): void; openRoomSheet(roomId: string, id: string): void; showNow(target: NowTarget): void; toggleCardsMenu(): void }) | null;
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
    this.tt.start({ live: this.hass, building: b, spec: view.historyEntities(), quality: this._quality, at, t: (k, vars) => translate(this.hass, k as I18nKey, vars) });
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

  /** Android's back gesture closes the View panel before it leaves the page (#250, back-stack.ts). */
  private readonly backLayers = new BackLayers("panel");

  /** What is open over the page follows Back and Forward (#322, back-stack.ts). */
  private syncBack(changed: PropertyValues | Map<string, unknown>): void {
    const rows: Parameters<BackLayers["syncAll"]>[0] = [];
    const row = (prop: string, ...r: (typeof rows)[number]) => changed.has(prop) && rows.push(r);
    row("_viewOpen", "view", this._viewOpen && this._mode === "view", () => this.setViewOpen(false, true), () => this.setViewOpen(true));
    // the camera wall and the microphone check follow Back too (#322); the view bar's panel does so itself
    row("_cameraWall", "cameras", this._cameraWall && this._mode === "view", () => (this._cameraWall = false), () => (this._cameraWall = true));
    row("_micProbe", "mic", this._micProbe, () => ((this._micProbe = false), micProbeDone()));
    // a picked floor and an open room are steps of their own (#346): Back (Android's gesture, the browser's) takes the
    // same steps as the Back button on the bar, the room first, then the floor, before it leaves the page
    const floor = this._floorId;
    const room = this._roomId;
    row("_floorId", "floor", !!floor && (this.data.building?.floors.length ?? 0) > 1, () => ((this._roomId = null), (this._floorId = null)), floor ? () => (this._floorId = floor) : undefined);
    row("_roomId", "room", !!room, () => (this._roomId = null), room ? () => (this._roomId = room) : undefined);
    this.backLayers.syncAll(rows);
  }

  protected updated(changed: PropertyValues): void {
    if (this.mirror) return markLanguage(this, uiLanguage(this.hass));
    this.announceView();
    this.syncBack(changed);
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
    if (this._roomId) this._roomId = null;
    else if (this._floorId && (this.data.building?.floors.length ?? 0) > 1) this._floorId = null;
    else this.view3d()?.resetView();
  }

  private readonly onKey = (e: KeyboardEvent) => {
    // one step per press, and none for a dialog of Home Assistant over the panel (what is open in the 3D view closed first:
    // view-windows.ts, #761)
    if (e.key !== "Escape" || e.repeat || this._mode !== "view" || !keyFor(e, this)) return;
    // Esc first closes the View panel (focus back on its button, #247), then leaves the time travel, then goes up a level
    if (this._stylesOpen) this.setStylesOpen(false);
    else if (this._viewOpen) this.setViewOpen(false, true);
    else if (this.viewBar()?.close()) return;
    else if (this.tt.active) this.tt.stop();
    else {
      // the focus was in the room's panel, which goes: on to the bar (#754)
      const inRoom = !!this.renderRoot?.querySelector?.("fp3d-room-panel:focus-within");
      this.back();
      if (inRoom) void this.updateComplete.then(() => this.viewBar()?.focusMain());
    }
  };

  connectedCallback(): void {
    super.connectedCallback();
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
    this.addAsked = takeAddLink() ?? addLinkAfterReload();
    // the panel's page follows Back, Forward and its address (#322); a page a link asked for while it was away opens
    const asked = pageOf(location.hash);
    if (asked) this.showPage(asked);
    this.navRelease = navHost(this.pageNow(), pageOf, this.showPage);
    window.addEventListener("hashchange", this.onHash);
    window.addEventListener("location-changed", this.onHash);
    this.addEventListener("open-settings", this.onOpenSettings);
    this.addEventListener("open-extensions", this.onOpenExtensions);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("hashchange", this.onHash);
    window.removeEventListener("location-changed", this.onHash);
    this.removeEventListener("open-settings", this.onOpenSettings);
    this.removeEventListener("open-extensions", this.onOpenExtensions);
    this.listenTouches(false);
    this.backLayers.closeAll();
    this.navRelease?.();
    this.navRelease = null;
    this.tt.stop();
    this.locateLab?.();
    this.locateLab = null;
  }

  protected render() {
    if (this.hass && !languageReady(this.hass.language)) return nothing;
    if (this.mirror) return html`<fp3d-mirror-page .hass=${this.rawHass} .pairId=${this.mirror} .quality=${this._quality}></fp3d-mirror-page>`;
    const b = this.data.building;
    if (this.canEdit && this.hass) need(loadHomeSwitcher);
    const notices = this.noticeList(this._clean && this._mode === "view");
    this.noticeKey = notices.map((n) => n.key).join("|");
    return html`
      <div class="fp3d-app ${this._clean && this._mode === "view" ? "fp3d-clean" : ""} " style=${this.accentStyle()}>
        ${this._micProbe && this.hass ? html`<fp3d-mic-probe .hass=${this.rawHass} .building=${b} @close=${() => ((this._micProbe = false), micProbeDone())}></fp3d-mic-probe>` : nothing}
        ${this.pageBehind === "view" ? nothing : this.renderHeader(notices.length)}
        ${this.renderNotices(notices)}
        ${this.data.error && !b ? html`<p class="fp3d-message">${this.t("load_error")}: ${this.data.error}</p>` : nothing}
        ${!b && !this.data.error ? html`<p class="fp3d-message">${this.t("loading")}</p>` : nothing}
        ${b ? (this.pageBehind === "editor" && this.canEdit ? this.renderEditor(b) : this.pageBehind === "extensions" && this.canEdit ? this.renderExtensions() : this.renderView(b)) : nothing}
        ${b && this._mode === "settings" && !this._tablet ? this.renderSettings(b) : nothing}
      </div>
    `;
  }

  /** What the view bar shows of the panel (#754). */
  private barContext(b: Building, noticeCount: number): BarContext {
    return {
      floors: this.floorsDown(b),
      floorId: b.floors.length > 1 ? this._floorId : null,
      roomId: this._roomId,
      groups: this.groups(b),
      cameras: !this.tt.active && this.hasCameras(b),
      camerasOn: this._cameraWall,
      cards: this._cards,
      plan2d: this._plan2d,
      timeTravel: this.tt.active,
      look: shownStyle(this._theme, this.hass, b.settings as StylePlan | undefined),
      canEdit: this.canEdit && !this._tablet,
      share: this.canShare(b),
      tablet: this._tablet,
      // Home Assistant hides its sidebar on a phone, and where its user says so
      haMenu: !this._tablet && (this.narrow || (this.hass as { dockedSidebar?: string }).dockedSidebar === "always_hidden"),
      notices: this._noticesHidden === this.noticeKey ? noticeCount : 0,
      solo: this._solo,
      homeName: this.data.homeName ?? "",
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
    if (what === "floor") {
      // the place one is at already: the camera goes back to where it shows the whole of it
      if (value === this._floorId && !this._roomId) this.view3d()?.resetView();
      this._floorId = value;
      this._roomId = null;
    } else if (what === "room") {
      const [floorId, roomId] = value!.split("|") as [string, string];
      // the open room again: its closed panel comes back, else one steps out of the room
      if (roomId === this._roomId && this._shutRoom !== roomId) {
        this._roomId = null;
        return;
      }
      if ((this.data.building?.floors.length ?? 0) > 1) this._floorId = floorId;
      this._roomId = roomId;
      this._shutRoom = null;
      void this.focusRoomPanel();
    } else if (what === "plan2d") this.setPlan2d(value === "1");
    else if (what === "look") {
      const before = this._theme;
      prefs.set("theme", value!);
      this.readPrefs();
      if (before !== this._theme) announce(lookAnnouncement(before, this._theme, (k, v) => this.t(k as I18nKey, v)));
    } else if (what === "styles") {
      need(loadStylesDialog);
      this.setStylesOpen(true);
    } else if (what === "cameras") this._cameraWall = !this._cameraWall;
    else if (what === "view-settings") {
      need(loadViewPanel);
      this.setViewOpen(true);
    } else if (what === "cards-list") this.view3d()?.toggleCardsMenu();
    else if (what === "tt") this.toggleTimeTravel();
    else if (what === "share") void this.openShare();
    else if (what === "ha-menu") this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
    // the editor opens where one is (#249)
    else if (what === "editor") this.openInEditor(this._floorId, this._roomId);
    else if (what === "extensions") this.setMode("extensions");
    else if (what === "settings") this.openSettings();
    else if (what === "notices") this._noticesHidden = "";
    else if (what === "solo") saveSolo((this._solo = value === "1"));
    else if (what === "clean") {
      this._clean = true;
      prefs.set("clean", "1");
    } else (this.view3d() as unknown as { barDo(what: string, value: string | null): void } | null)?.barDo(what, value);
    // the 3D view draws first; then the bar reads what changed
    setTimeout(() => this.viewBar()?.requestUpdate(), 60);
  };

  /** What lies over the 3D view: its cards and windows keep clear of it (#762). */
  private readonly overView = (): (Element | null)[] => [...(this.viewBar()?.plates() ?? []), this.renderRoot.querySelector("fp3d-room-panel"), this.renderRoot.querySelector("fp3d-time-bar")];

  private readonly barView = () => this.view3d() as unknown as BarView | null;

  private renderHomeSwitcher(slot: string | typeof nothing) {
    if (!this.canEdit || !this.hass || this._tablet) return nothing;
    return html`<fp3d-home-switcher
      slot=${slot}
      .hass=${this.rawHass}
      .home=${this.data.homeId}
      @home-settings=${() => this.openSettings("homes", "homes")}
      @home-open=${(e: CustomEvent<{ home: string | null }>) => this.openHome(e.detail.home ?? undefined)}
    ></fp3d-home-switcher>`;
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
   * The header of the editor, Extensions and Settings (#755): these pages are a step away from the house, so it is the way
   * back, the page's name, the home in the editor, and the save line. The 3D view has none.
   */
  private renderHeader(noticeCount: number) {
    return html`<header class="fp3d-header">
      <button class="fp3d-to-view" @click=${() => this.setMode("view")}>${uiIcon("back")} ${this.t("view_3d")}</button>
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
        ${text ? html`<span class="fp3d-save-dot" aria-hidden="true"></span><span class="fp3d-save-text">${text}</span>` : nothing}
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
    return notices;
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

  /**
   * "Loading …" while the editor bundle (editor and extensions page) is fetched, or why it failed (#52: a failure used
   * to leave "Loading …" up for good); nothing once it is there.
   */
  private editorPending() {
    if (this._editorReady) return null;
    if (this._editorError) return html`<div class="fp3d-empty"><p>${this.t("load_error")}: ${this._editorError}</p></div>`;
    loadEditor().then(
      () => (this._editorReady = true),
      (err: unknown) => (this._editorError = String(err)),
    );
    return html`<div class="fp3d-empty"><p>${this.t("loading")}</p></div>`;
  }

  /** The extensions page (built-in features, fun extras, packs); it comes with the editor bundle. */
  private renderExtensions() {
    void this.data.loadLibrary();
    const pending = this.editorPending();
    if (pending) return pending;
    // a chunk of the editor bundle (#245): the page shows once its code is there
    if (!customElements.get("fp3d-extensions")) {
      loadExtensionsPage().then(
        () => this.requestUpdate(),
        (err: unknown) => console.error("Home 3D: the Extensions page failed to load", err),
      );
      return html`<div class="fp3d-empty"><p>${this.t("loading")}</p></div>`;
    }
    return html`<fp3d-extensions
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
      @packs-changed=${() => {
        dropAddLink();
        void this.data.reloadPacks();
      }}
    ></fp3d-extensions>`;
  }

  /** The Settings page (#139), a dialog over the page behind it (#496): its own bundle, loaded the first time the tab opens. */
  private renderSettings(b: Building) {
    if (!this._settingsReady) {
      if (this._settingsError) return html`<div class="fp3d-empty fp3d-settings-wait"><p>${this.t("load_error")}: ${this._settingsError}</p></div>`;
      loadSettings().then(
        () => (this._settingsReady = true),
        (err: unknown) => (this._settingsError = String(err)),
      );
      return html`<div class="fp3d-empty fp3d-settings-wait"><p>${this.t("loading")}</p></div>`;
    }
    // Back to the page's plain address (#322) is a fresh page: its first section
    return keyed(this.settingsKey, html`<fp3d-settings-page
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
    ></fp3d-settings-page>`);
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
    const pending = this.editorPending();
    if (pending) return pending;
    return html`<fp3d-editor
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
    ></fp3d-editor>`;
  }

  /** Focus goes on to the room panel once the room is chosen, not back to the page (#259, V19). */
  private async focusRoomPanel(): Promise<void> {
    await this.updateComplete;
    await customElements.whenDefined("fp3d-room-panel");
    await (this.renderRoot.querySelector("fp3d-room-panel") as (HTMLElement & { focusHeading?: () => Promise<void> }) | null)?.focusHeading?.();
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
      const ed = this.renderRoot.querySelector<HTMLElement & { goToRoom(floor: string | null, room: string | null): boolean; updateComplete: Promise<unknown> }>("fp3d-editor");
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
        class="fp3d-stage-wrap ${check ? "fp3d-now-check" : ""} ${this.roomPanelShown && !check ? "fp3d-room-open" : ""} ${this._controlsRight ? "fp3d-side-right" : ""} ${tt ? "fp3d-tt" : ""}"
        style=${`--vb-rows:${barRowCount(bar)}`}
      >
        <fp3d-view3d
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
          .floorThumbs=${this._floorPics}
          .floorStack=${this._floorStack}
          .roomLabels=${this._roomNames}
          .hiddenTypes=${this._hidden}
          .furnitureOn=${this._furnitureOn}
          .pulse=${this._pulse}
          .controlsRight=${this._controlsRight}
          .keepView=${this._keepView}
          .angleLock=${this._angleLock}
          .windowSpill=${this._windowSpill}
          .sunHeight=${this._sunHeight}
          .navButtons=${this._navButtons}
          ?trail=${this._trail}
          .cameraWall=${this._cameraWall && !tt}
          @camera-wall-close=${() => (this._cameraWall = false)}
          @camera-wall-open=${() => (this._cameraWall = true)}
          .clean=${this._clean}
          .cleanButton=${true}
          @status-change=${() => setTimeout(() => this.viewBar()?.requestUpdate(), 0)}
          @walk-change=${(e: CustomEvent<boolean>) => (this._walking = e.detail)}
          @clean-toggle=${() => {
            this._clean = !this._clean;
            prefs.set("clean", this._clean ? "1" : "0");
          }}
          .weather=${this._weather}
          .flows=${this._flows}
          .holograms=${this._holos}
          @holos-set=${(e: CustomEvent<boolean>) => {
            this._holos = e.detail;
            prefs.set("holos", e.detail ? "1" : "0");
          }}
          @cards-info=${(e: CustomEvent<{ total: number; hidden: number; open: boolean }>) => {
            this._cards = e.detail;
          }}
          .overView=${this.overView}
          @window-open=${() => {
            // one window at a time (#761)
            this._viewOpen = false;
            this.setStylesOpen(false);
            this.viewBar()?.open(null);
          }}
          .doorPins=${this._doorPins}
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
          .rooms=${viewRooms({ phone: true, solo: this._solo, roomId: this._roomId })}
          .wallMode=${this._wallMode}
          .explode=${this._explode}
          .keepRoof=${this._keepRoof}
          .markerMode=${this._markers}
          .pinSize=${this._pinSize}
          .heatMode=${this._heat}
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
          @room-tap=${this.onRoomTap}
          @open-extensions=${() => this.setMode("extensions")}
          @floor-tap=${(e: CustomEvent<{ floorId: string | null }>) => {
            this._floorId = e.detail.floorId;
            this._roomId = null;
          }}
          @back=${() => this.back()}
          @plan-change=${this.onPlanChange}
        ></fp3d-view3d>
        ${this.roomPanelShown && !check
          ? (need(loadRoomPanel), html`<fp3d-room-panel
              class="fp3d-room-panel"
              ?collapsible=${isPhoneWidth(innerWidth)}
              .startFolded=${prefs.get("room_fold") === "1"}
              @fold=${(e: CustomEvent<boolean>) => prefs.set("room_fold", e.detail ? "1" : "0")}
              @camera-look=${(e: CustomEvent<{ entity: string }>) => this.view3d()?.lookThrough(e.detail.entity)}
              .hass=${hass}
              ?readOnly=${tt}
              ?noLook=${this._plan2d}
              ?canEdit=${this.canEdit && !this._tablet}
              @plan-change=${this.onPlanChange}
              .room=${b.floors.flatMap((f) => zonesOf(f)).find((r) => r.id === this._roomId) ?? null}
              .floor=${b.floors.find((f) => zonesOf(f).some((r) => r.id === this._roomId)) ?? null}
              .building=${b}
              .confirmEntities=${confirmEntities(this.hass, b.floors, b.settings.roof?.windows)}
              .sheets=${this._roomId ? (this.view3d()?.roomSheets(this._roomId) ?? null) : null}
              @sheet-open=${(e: CustomEvent<{ id: string }>) => this._roomId && this.view3d()?.openRoomSheet(this._roomId, e.detail.id)}
              .tvs=${this.roomTvs}
              @tv-open=${(e: CustomEvent<{ id: string }>) => this.view3d()?.openTv(e.detail.id)}
              @close=${() => (this._shutRoom = this._roomId)}
            ></fp3d-room-panel>`)
          : nothing}
        ${this.tt.session ? html`<fp3d-time-bar .session=${this.tt.session} ?demo=${showsDemo(hass)}></fp3d-time-bar>` : nothing}
        ${showsDemo(hass) && !this.tt.session ? html`<div class="fp3d-demo-chip" title=${this.t("demo_hint")}>${this.t("demo_chip")}</div>` : nothing}
        ${this._clean
          ? nothing
          : html`<fp3d-view-bar
              ?room=${this.roomPanelShown && !check}
              .hass=${hass}
              .building=${b}
              .ctx=${bar}
              .view=${this.barView}
              @bar-do=${this.onBarDo}
              @bar-sheet=${(e: CustomEvent<BarSheet>) => {
                this._barSheet = e.detail;
                if (!e.detail) return;
                this._viewOpen = false;
                this.view3d()?.closeWindows();
              }}
              @bar-find=${(e: CustomEvent<SearchItem>) => this.renderRoot.querySelector<HTMLElement & { goTo(item: SearchItem): void }>("fp3d-view3d")?.goTo(e.detail)}
              >${this.renderHomeSwitcher("home")}</fp3d-view-bar
            >`}
        ${this._viewOpen && !this._clean
          ? (need(loadViewPanel), html`<fp3d-view-panel
              id="fp3d-view-panel"
              .hass=${this.rawHass}
              .context=${this.viewContext(b)}
              @view-change=${this.onViewChange}
              @styles-open=${() => (this.setViewOpen(false), this.setStylesOpen(true))}
              @view-close=${(e: CustomEvent<{ outside?: boolean } | null>) => this.setViewOpen(false, !e.detail?.outside)}
            ></fp3d-view-panel>`)
          : nothing}
        ${this._stylesOpen && !this._clean && this._mode === "view"
          ? (need(loadStylesDialog),
            html`<fp3d-styles-dialog
              .hass=${this.rawHass}
              .styles=${b.settings.styles_custom}
              .canEdit=${this.canEdit}
              .current=${shownStyle(this._theme, this.hass, b.settings as StylePlan | undefined)}
              @view-change=${this.onViewChange}
              @styles-preview=${(e: CustomEvent<{ style: unknown }>) => (this.view3d() as (HTMLElement & { previewStyle?(s: unknown): void }) | null)?.previewStyle?.(e.detail.style)}
              @styles-change=${(e: CustomEvent<{ styles: CustomStyle[] }>) => this.editPlan({ ...b, settings: { ...b.settings, styles_custom: e.detail.styles.length ? e.detail.styles : null } }, "styles_custom")}
              @styles-close=${() => this.setStylesOpen(false)}
            ></fp3d-styles-dialog>`)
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
      </div>
    `;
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
      fp3d-home-switcher {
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
        .fp3d-header {
          gap: 8px;
          padding-right: 8px;
        }
        .fp3d-save-text {
          overflow: hidden;
          text-overflow: ellipsis;
        }
      }
      /* phones (#249): one 52 px row, the save line a dot */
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
        .fp3d-notices {
          padding: 6px 8px;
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
      /* the heights of the view bar at the foot (#754, components/view-bar.ts): --vb-rows (0 to 2) rows of floors and rooms
         over its line, or a phone's buttons. What floats over the house keeps clear of it with the same numbers. */
      .fp3d-stage-wrap {
        --vb-row: 42px;
        --vb-line: 52px;
        --vb-gap: 6px;
        --vb-foot: 14px;
        --vb-h: calc(var(--vb-foot) + var(--vb-line) + var(--vb-rows, 1) * (var(--vb-row) + var(--vb-gap)));
        position: relative;
        flex: 1;
        min-height: 0;
        display: flex;
        container-type: size;
        container-name: fp3d;
      }
      @media (pointer: coarse) {
        .fp3d-stage-wrap {
          --vb-row: 46px;
          --vb-line: 56px;
        }
      }
      @media ${unsafeCSS(SHORT_MEDIA)} {
        .fp3d-stage-wrap {
          --vb-row: 44px;
          --vb-line: 48px;
          --vb-foot: 8px;
          --vb-h: calc(var(--vb-foot) + var(--vb-line) + min(1, var(--vb-rows, 1)) * (var(--vb-row) + var(--vb-gap)));
        }
      }
      @media ${unsafeCSS(PHONE_MEDIA)} {
        .fp3d-stage-wrap {
          --vb-row: 44px;
          --vb-line: 54px;
          --vb-gap: 0px;
          --vb-foot: var(--fp3d-safe-b);
        }
      }
      .fp3d-stage-wrap fp3d-view3d {
        flex: 1;
      }
      .fp3d-room-panel {
        position: absolute;
        top: 14px;
        right: 14px;
        bottom: 14px;
        width: min(360px, calc(100% - 28px));
        display: flex;
        flex-direction: column;
        justify-content: flex-start;
        pointer-events: none;
        /* over the view's passive overlays, the clock (#313) and the falling snow among them */
        z-index: 4;
      }
      fp3d-view3d {
        --fp3d-bottom-inset: var(--vb-h);
      }
      .fp3d-now-check fp3d-view3d {
        --fp3d-bottom-inset: calc(190px + var(--fp3d-safe-b));
      }
      .fp3d-clean fp3d-view3d {
        --fp3d-bottom-inset: 0px;
      }
      .fp3d-furnish-bar {
        bottom: calc(var(--vb-h) + 12px);
      }
      fp3d-view-panel {
        bottom: calc(var(--vb-h) + 8px);
        max-height: calc(100% - var(--vb-h) - 20px);
      }
      /* time travel: its bar at the foot; the rows of the view bar (without the line) and the room panel above it */
      .fp3d-tt {
        --vb-h: calc(var(--vb-foot) + var(--vb-rows, 1) * (var(--vb-row) + var(--vb-gap)));
      }
      .fp3d-tt > * {
        --fp3d-tt-h: 64px;
      }
      .fp3d-tt fp3d-view3d {
        --fp3d-bottom-inset: calc(var(--vb-h) + var(--fp3d-tt-h));
      }
      .fp3d-tt .fp3d-room-panel {
        bottom: calc(var(--fp3d-tt-h) + 6px);
      }
      .fp3d-tt fp3d-view-panel {
        bottom: calc(var(--fp3d-tt-h) + var(--vb-h) + 8px);
        max-height: calc(100% - var(--fp3d-tt-h) - var(--vb-h) - 20px);
      }
      /* phones and portrait tablets: panel as a sheet at the bottom, the switches step aside */
      @container fp3d ((max-width: 700px) or ((orientation: portrait) and (max-width: 1000px))) {
        .fp3d-room-panel {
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
        .fp3d-tt .fp3d-room-panel {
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
        .fp3d-room-open fp3d-view3d {
          --fp3d-bottom-inset: calc(var(--vb-h) + var(--fp3d-sheet-h, 46%) + 8px);
        }
      }
      /* an open room panel and the View panel side by side where the stage is not wide enough to centre it (#247) */
      @container fp3d (max-width: 1180px) {
        .fp3d-room-open fp3d-view-panel {
          left: 12px;
          transform: none;
        }
      }
      .fp3d-message,
      .fp3d-empty {
        padding: 32px 20px;
        color: var(--fp3d-muted);
        text-align: center;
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
      /* phones: the bar is one surface along the foot, so the house stands above its buttons and floors, not behind them. The
         rooms of a floor rise over the picture's edge, which then does not jump. */
      @media ${unsafeCSS(PHONE_MEDIA)} {
        fp3d-view3d {
          --fp3d-bottom-inset: max(0px, (var(--vb-rows, 1) - 1) * var(--vb-row));
          margin-bottom: calc(var(--vb-foot) + var(--vb-line) + min(1, var(--vb-rows, 1)) * var(--vb-row));
        }
        .fp3d-tt fp3d-view3d {
          --fp3d-bottom-inset: max(0px, (var(--vb-rows, 1) - 1) * var(--vb-row));
          margin-bottom: calc(var(--fp3d-tt-h) + var(--vb-foot) + min(1, var(--vb-rows, 1)) * var(--vb-row));
        }
        .fp3d-clean fp3d-view3d,
        fp3d-view3d[walking] {
          margin-bottom: 0;
        }
        .fp3d-room-panel {
          left: 0;
          right: 0;
          bottom: var(--vb-h);
          /* it stands on the rows */
          --fp3d-rp-foot: 0;
          max-height: var(--rp-max);
          --rp-max: calc(100% - var(--vb-h) - var(--fp3d-tt-h, 0px) - 78px);
        }
        /* open it shows at least three rows, however low it was dragged (#776) */
        .fp3d-room-panel:not([compact]) {
          min-height: min(var(--rp-max), 410px + var(--fp3d-rp-extra, 0) * 44px);
        }
        /* a page of its own there */
        fp3d-view-panel,
        .fp3d-tt fp3d-view-panel {
          bottom: 0;
          max-height: none;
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
