// The sheet of an open room (#805): its name with a line that says how it is there, one dimmer for all its lights, up to
// three scenes, a tile for what is on or can be set, and two lines that open: each light, and the rest (cameras,
// sensors, what is not reachable). On a wide screen it stands beside the picture, has a tile for each group of lamps and
// one button for everything else; on a phone it is a sheet from the bottom. The order is the same. What goes where is
// worked out in room-sheet.ts, the names in names.ts; this file draws and switches.

import { defineElement } from "../define.ts";
import { css, html, LitElement, nothing, unsafeCSS, type TemplateResult, type PropertyValues } from "lit";
import { areaEntities, coverControls, fromCelsius, furnitureEntities, groupByDevice, isActive, isUnavailable, kindOf, roomClimateSensors, roomClimateValue, roomPanelEntities, slatsInverted, slatTilt, TOGGLE_KINDS, tempUnit, type DeviceKind, windowMotors } from "../devices.ts";
import { askConfirm } from "../ask.ts";
import { callServiceSafe } from "../failure.ts";
import { confirmGroup } from "../confirm-group.ts";
import "./ask-dialog.ts";
import "./dim-bar.ts";
import { formatNumber, translate, type I18nKey } from "../i18n.ts";
import { released } from "../features.ts";
import { furnitureName } from "../furniture-names.ts";
import { locatedPersons, personsShown } from "../presence.ts";
import { iconPath } from "../icons.ts";
import { openMoreInfo, stateText } from "../markers.ts";
import { itemKind, runsProgramme } from "../item-kind.ts";
import { pointInPolygon, zonesOf, type Building, type Floor, type Furniture, type Room } from "../model.ts";
import { gestureAction, runItemAction, type ItemAction } from "../item-actions.ts";
import { maySwitch } from "../may-switch.ts";
import { cleanName, cleanNames } from "../names.ts";
import { isPrinter } from "../printer.ts";
import { readingIcon } from "../reading-icons.ts";
import { roofWindowsOver } from "../solar.ts";
import { cleanRoomCall, roomCleaner } from "../room-cleaning.ts";
import { bulbsOf, dimmable, dimTargets, drawOf, firstScenes, joinNumbered, lampOn, lightLevel, roomSheet, warmSteps, type Lamp, type RoomSheet, type Tile } from "../room-sheet.ts";
import { matters, RUNNING_W } from "../room-show.ts";
import { arrangePanel, groupOrder, type ArrangedPanel } from "../panel-layout.ts";
import { PHONE_MEDIA } from "../phone.ts";
import { controls, tokens } from "../styles.ts";
import { whole, wholeCss } from "../whole-picture.ts";
import { FloatResize, SheetResize, type Edge } from "../float-panel.ts";
import { SheetPull, glideHeight } from "../sheet-pull.ts";
import type { HassEntity, HomeAssistant } from "../types.ts";
import { iso } from "../text-direction.ts";
import { offerUndo, restoreAll, undoNow, UNDO_EVENT, type UndoDetail } from "../undo-bar.ts";

const CAMERA_REFRESH_MS = 3000;
/** A second tap this soon is the same tap: "Off", tapped twice, must not undo itself. */
const TWICE_MS = 700;
/** How long a button shows what was asked for while the device has not answered. */
const HOPE_MS = 2500;
/** The same for a chosen temperature: a heat pump takes some seconds. */
const HOPE_HEAT_MS = 15_000;
/** The scenes that stand in the sheet; the rest opens behind "…". */
const SCENES = 3;
/** The lamps that get a tile on a wide screen; all of them are behind the last button. */
const LAMP_TILES = 6;

/** A TV of the room as its tile shows it. */
export interface RoomTv {
  /** The player whose view opens. */
  id: string;
  players: string[];
  name: string;
  text: string;
  on: boolean;
  /** Its power button was pressed and it has not answered yet. */
  turning?: "on" | "off";
}

/** Colours offered for colour lights, by name (warm white first). */
const SWATCHES: [I18nKey, [number, number, number]][] = [
  ["panel_col_warm", [255, 181, 71]],
  ["panel_col_white", [255, 236, 210]],
  ["panel_col_cyan", [55, 224, 255]],
  ["panel_col_blue", [91, 124, 255]],
  ["panel_col_pink", [255, 95, 210]],
  ["panel_col_green", [120, 255, 150]],
];

const line = (d: string, size = 24) =>
  html`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${d} /></svg>`;
const CHEVRON = "M9 6l6 6-6 6";
const DOTS = "M4.8 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0M11 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0M17.2 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0";
const SPEAKER = "M6.5 3.5h11v17h-11zM12 11a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 7h.01";
const WASHER = "M5 3.5h14v17H5zM12 8.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM8 6h.01M11 6h.01M9.3 13.4c1.6-1.2 3.6 1 5.4-.2";
const PRINTER = "M4.5 4h15v16h-15zM4.5 8h15M12 8v3M10.5 11h3l-1.5 2zM8 17.5h8M9.5 15.5h5v2";

type Machines = Map<string, { power: string | null }>;

interface RoomPrinter {
  id: string;
  name: string;
  text: string;
  on: boolean;
  light: string | null;
  ids: string[];
}

export class Fp3dRoomPanel extends LitElement {
  static properties = {
    hass: { attribute: false },
    room: { attribute: false },
    floor: { attribute: false },
    building: { attribute: false },
    confirmEntities: { attribute: false },
    sheets: { attribute: false },
    tvs: { attribute: false },
    readOnly: { type: Boolean },
    lightsOnly: { type: Boolean },
    noLook: { type: Boolean },
    canEdit: { type: Boolean },
    viewOnly: { type: Boolean },
    _showAll: { state: true },
    _editing: { state: true },
    _cleaner: { state: true },
    _tick: { state: true },
    _folds: { state: true },
    _open: { state: true },
    _fired: { state: true },
    _undo: { state: true },
  };

  declare hass: HomeAssistant;
  declare room: Room | null;
  /** Floor of the room: the panel shows what the plan shows in the room. */
  declare floor: Floor | null;
  /** The whole building: the roof windows over the room show in its card too. */
  declare building: Building | null;
  /** Entities that ask before they are switched. */
  declare confirmEntities: Set<string> | null;
  /** Time travel: the panel shows the past and switches nothing. */
  declare readOnly: boolean;
  /** Only the room's lights: the dimmer for all, then each lamp (the icon for many lamps opens it, #802). */
  declare lightsOnly: boolean;
  /** With readOnly: the card only looks (#553), it is not the past that is shown. */
  declare viewOnly: boolean;
  /** The 2D plan (#41) has no camera to look through: the button stays away. */
  declare noLook: boolean;
  /** What modules offer in this room (📢 an announcement …): a button each, a tap fires "sheet-open" with its id. */
  declare sheets: { id: string; icon: string; title: string }[] | null;
  /** The TVs of the room (#774), from the 3D view: a tile each, which opens the TV view ("tv-open"). */
  declare tvs: ((hass: HomeAssistant, roomId: string) => RoomTv[]) | null;
  /** The TV's logic (tv-remote.ts, loaded with the first TV): its players that are not in the plan, and its power. */
  private tvAll: ((hass: HomeAssistant, players: readonly string[]) => string[]) | null = null;
  /** Who hears of a press on a TV's power button, on its card or here (tv-remote.ts). */
  private presses: Set<() => void> | null = null;
  private readonly onPress = (): void => this.requestUpdate();
  private tvMemo: { entities: unknown; key: string; ids: Set<string> } | null = null;
  /** What reads a printer (printer-live.ts, loaded with the first printer). */
  private printing: typeof import("../printer-live.ts") | null = null;
  /** On the editors list (#229): may change what the panel lists ("Edit list"), for every viewer. */
  declare canEdit: boolean;
  /** "Edit list" is open (#229); true once its lazy chunk has loaded. */
  private declare _editing: boolean;
  /** The robot that cleans this room by its Home Assistant area (#648): null until known, and when there is none. */
  private declare _cleaner: string | null;
  private cleanerKey = "";
  /** Show the other devices of the area as well (their main entities). */
  private declare _showAll: boolean;
  /** Bumped every few seconds while the panel is open, so camera snapshots refresh. */
  private declare _tick: number;
  /** The lines that are open: "lights", "rest", "all", "covers", "scenes". */
  private declare _folds: ReadonlySet<string>;
  /** The one device whose controls are open (a lamp, a blind, the heating). */
  private declare _open: string | null;
  /** The scene just started. */
  private declare _fired: string | null;
  /** The button that says "Undo" now, and the number of its offer (undo-bar.ts). */
  private declare _undo: { key: string; id: number } | null;
  private cameraTimer: ReturnType<typeof setInterval> | undefined;
  private memo: { entities: HomeAssistant["entities"]; floor: Floor | null; building: Building | null; room: Room; shown: string[]; more: string[]; own: Map<string, string>; machines: Machines; taps: Map<string, ItemAction>; placed: Set<string> } | null = null;
  private nameMemo: { entities: unknown; language: unknown; key: string; names: Map<string, string> } | null = null;
  /** The order things have while the room is open. */
  private stay: { room: string; tiles: string[]; lamps: string[] } = { room: "", tiles: [], lamps: [] };
  /** What a button asked for, until the device says it. */
  private readonly hopes = new Map<string, { value: boolean | number; timer: ReturnType<typeof setTimeout> }>();
  private pressed = { key: "", at: 0 };
  private hasCameras = false;

  constructor() {
    super();
    this.room = null;
    this.floor = null;
    this.building = null;
    this.sheets = null;
    this.tvs = null;
    this.readOnly = false;
    this.lightsOnly = false;
    this.viewOnly = false;
    this.canEdit = false;
    this._editing = false;
    this._cleaner = null;
    this._showAll = false;
    this._tick = 0;
    this._folds = new Set();
    this._open = null;
    this._fired = null;
    this._undo = null;
  }

  /** The panel's own size, set by dragging its edges (#267), kept per device. */
  private readonly resizer = new FloatResize(this, "room_size");
  /** The sheet's height on phones, set by dragging its grab bar (#353), kept per device. */
  private readonly sheetSizer = new SheetResize(this, "room_sheet");
  private readonly onWindow = () => {
    this.resizer.apply();
    this.requestUpdate();
  };
  /** The offer of "Undo" went, by itself or because it was taken. */
  private readonly onUndo = (e: Event) => {
    const d = (e as CustomEvent<UndoDetail>).detail;
    if (d.open || d.id !== this._undo?.id) return;
    if (d.undone) this.hope(this._undo.key, true);
    this._undo = null;
  };

  connectedCallback(): void {
    super.connectedCallback();
    this.resizer.load();
    this.sheetSizer.load();
    window.addEventListener("resize", this.onWindow);
    this.presses?.add(this.onPress);
    window.addEventListener(UNDO_EVENT, this.onUndo);
    // snapshots every few seconds are much lighter for a wall tablet than a permanent stream
    this.cameraTimer = setInterval(() => {
      if (this.hasCameras && !document.hidden) this._tick++;
    }, CAMERA_REFRESH_MS);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("resize", this.onWindow);
    this.presses?.delete(this.onPress);
    window.removeEventListener(UNDO_EVENT, this.onUndo);
    clearInterval(this.cameraTimer);
    this.forget();
  }

  /** Another room, or the panel is gone: nothing waits any more. */
  private forget(): void {
    for (const x of this.hopes.values()) clearTimeout(x.timer);
    this.hopes.clear();
    this._undo = null;
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private call(domain: string, service: string, data: Record<string, unknown>, failed?: () => void): void {
    if (this.readOnly) return;
    callServiceSafe(this.hass, domain, service, data, (error) => (failed?.(), this.t("service_failed", { error })));
  }

  /** Beside the picture, not a sheet from the bottom. */
  private get wide(): boolean {
    return this.isConnected && !this.sheetSizer.sheet;
  }

  // ------------------------------------------------------------------ names

  /** The names of everything the room lists, worked out together: no two are alike. */
  private nameAll(ids: readonly string[]): void {
    const key = `${this.room?.id}|${ids.join()}`;
    const m = this.nameMemo;
    if (m?.key === key && m.entities === this.hass.entities && m.language === this.hass.language) return;
    this.nameMemo = { entities: this.hass.entities, language: this.hass.language, key, names: cleanNames(this.hass, ids, { plan: this.building, room: this.room?.name, own: (id) => this.memo?.own.get(id) }) };
  }

  private name(id: string): string {
    return this.nameMemo?.names.get(id) ?? cleanName(this.hass, id, { plan: this.building, room: this.room?.name, own: this.memo?.own.get(id) });
  }

  // ------------------------------------------------------------------ asking, undo

  /** Ask first for devices marked so (a blind that must not move by accident). */
  private async askFor(id: string): Promise<boolean> {
    return !this.confirmEntities?.has(id) || (await this.ask(this.name(id)));
  }

  private ask(name: string): Promise<boolean> {
    return askConfirm(this.t("confirm_switch", { name }), { ok: this.t("action_confirm_ok"), cancel: this.t("cancel") });
  }

  /** A blind's slider let go: a blind marked "ask first" asks before it moves, after a no the slider goes back (#648). */
  private async moveSlider(e: Event, id: string, was: number, send: (to: number) => void): Promise<void> {
    const input = e.target as HTMLInputElement;
    const to = Number(input.value);
    if (await this.askFor(id)) send(to);
    else input.value = String(was);
  }

  /** The group buttons ("Off", "Open" …) ask first once when any of the devices does (#162). True: it was sent. */
  private async callAll(domain: string, service: string, ids: string[], data: Record<string, unknown> = {}): Promise<boolean> {
    if (this.readOnly || !ids.length) return false;
    const ok = await confirmGroup(ids, this.confirmEntities, (id) => this.name(id), (names) => this.ask(names));
    if (ok) this.call(domain, service, { entity_id: ids, ...data });
    return ok;
  }

  /** The same button again within a moment: the second half of a double tap. */
  private twice(key: string): boolean {
    const now = Date.now();
    const again = this.pressed.key === key && now - this.pressed.at < TWICE_MS;
    this.pressed = { key, at: now };
    return again;
  }

  /** What a button shows: what was asked for, until the device says so or did not in time. */
  private hoped<T extends boolean | number>(key: string, real: T): T {
    const h = this.hopes.get(key);
    if (!h || typeof h.value !== typeof real) return real;
    if (h.value === real) {
      clearTimeout(h.timer);
      this.hopes.delete(key);
      return real;
    }
    return h.value as T;
  }

  private hope(key: string, value: boolean | number, ms = HOPE_MS): void {
    clearTimeout(this.hopes.get(key)?.timer);
    this.hopes.set(key, {
      value,
      timer: setTimeout(() => {
        this.hopes.delete(key);
        this.requestUpdate();
      }, ms),
    });
    this.requestUpdate();
  }

  /**
   * The one button that switches something, always at the same place: "Off", then "Undo" for 6 seconds, then "On".
   * `off` and `turnOn` send the call; false: nothing was sent (the question was answered with no). `ids`: what Undo
   * brings back, each lamp with its own light; without them Undo turns it on.
   */
  private power(o: { key: string; on: boolean; name: string; ids?: string[]; off: () => Promise<boolean>; turnOn: () => Promise<boolean>; cls?: string; turning?: "on" | "off" }) {
    const on = this.hoped(o.key, o.on);
    const waits = this._undo?.key === o.key && !on;
    // on its way (a TV takes its time): only the way back can be pressed
    const busy = !waits && !!o.turning;
    const label = this.t(waits ? "undo" : (busy ? o.turning === "off" : on) ? "state_off" : "state_on");
    const press = async () => {
      if (busy || this.readOnly || this.twice(o.key)) return;
      if (waits) return void undoNow();
      if (on) {
        const back = o.ids ? restoreAll(this.hass, o.ids) : null;
        if (!(await o.off())) return;
        this.hope(o.key, false);
        const undo = back?.length ? () => back.forEach((c) => this.call(c.domain, c.service, c.data)) : () => void o.turnOn();
        this._undo = { key: o.key, id: offerUndo({ text: this.t("undo_off", { name: o.name }), undo, ids: o.ids ?? [], from: this, quiet: true }) };
      } else if (await o.turnOn()) this.hope(o.key, true);
    };
    return html`<button class="fp3d-rp-act ${o.cls ?? ""} ${waits ? "fp3d-rp-undo" : ""}" aria-label="${o.name}: ${label}" aria-busy=${busy ? "true" : nothing} aria-disabled=${busy ? "true" : nothing} @click=${press}>${label}</button>`;
  }

  private toggle(name: string, on: boolean, onToggle: () => void, disabled = false) {
    return html`<button class="fp3d-switch" role="switch" aria-checked=${on ? "true" : "false"} aria-label=${name} ?disabled=${disabled} @click=${() => !this.readOnly && onToggle()}></button>`;
  }

  /** Opens a device's own sheet: whoever holds the view may take "device-open", else Home Assistant's details open. */
  private openDevice(id: string): void {
    if (this.dispatchEvent(new CustomEvent("device-open", { detail: { id }, bubbles: true, composed: true, cancelable: true }))) openMoreInfo(this, id);
  }

  /** Whether a row or a tile may switch it: not a plug that must stay on, nor one whose tap in the plan does something else (#805). */
  private free(id: string): boolean {
    const tap = this.memo?.taps.get(id)?.action;
    if (tap && tap !== "toggle" && tap !== "perform_action" && !(tap === "more_info" && id.startsWith("light."))) return false;
    return maySwitch(this.hass, id, this.confirmEntities, this.memo?.own.get(id)) !== "sheet";
  }

  /** The plan's own tap for a device that switches something else than itself (its group, a script): a row does the same as its icon. */
  private ownTap(id: string): (() => Promise<boolean>) | null {
    const a = this.memo?.taps.get(id);
    if (!a || (a.action === "toggle" ? !a.target?.trim() || a.target.trim() === id : a.action !== "perform_action")) return null;
    const none = () => undefined;
    return async () =>
      (a.confirm || (await this.askFor(id))) &&
      runItemAction(a, id, {
        callService: async (d, s, data) => this.call(d, s, data),
        confirm: (text) => (text ? askConfirm(text, { ok: this.t("action_confirm_ok"), cancel: this.t("cancel") }) : this.ask(this.name(id))),
        moreInfo: none,
        camera: none,
        navigate: none,
        openUrl: none,
        ownHost: "",
        externalText: () => "",
      });
  }

  /** Switches one device, asking where it is marked; its button shows the new state at once. */
  private async flip(id: string, on: boolean, send: () => void): Promise<void> {
    if (this.readOnly || this.twice(id)) return;
    const own = this.ownTap(id);
    if (own) {
      if (await own()) this.hope(id, !on);
      return;
    }
    if (!(await this.askFor(id))) return;
    this.hope(id, !on);
    send();
  }

  /** Who is in the room now (locating), as a short line under the name. */
  private renderHere(room: Room) {
    if (!this.building || !released("locate") || !personsShown(this.building)) return nothing;
    const here = locatedPersons(this.hass, this.building).filter((p) => p.roomId === room.id);
    if (!here.length) return nothing;
    return html`<p class="fp3d-rp-facts fp3d-rp-here">
      ${here.map((p, i) => html`${i ? ", " : ""}<span style="color:${p.color}">●</span> ${iso(p.name)}`)}
    </p>`;
  }

  /** Focus moves to the room's name when the room was chosen from the Rooms picker (#259, V19). */
  async focusHeading(): Promise<void> {
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>(".fp3d-rp-head h2")?.focus();
  }

  protected willUpdate(): void {
    this.findCleaner();
    const id = this.room?.id ?? "";
    if (this.stay.room === id) return;
    this.stay = { room: id, tiles: [], lamps: [] };
    this.forget();
    this._folds = new Set();
    this._open = null;
  }

  /** Looks for the robot that cleans this room (when the room, the registry or the lock changes); never in time travel or on a card that only looks. */
  private findCleaner(): void {
    const area = this.room?.area_id ?? null;
    const hass = this.hass;
    const locked = this.readOnly;
    const key = `${area ?? ""}|${locked}`;
    if (!hass || (key === this.cleanerKey && this.cleanerEntities === hass.entities)) return;
    this.cleanerKey = key;
    this.cleanerEntities = hass.entities;
    // never the last room's robot while this one's is looked up
    this._cleaner = null;
    if (locked || !area) return;
    void roomCleaner(hass, area, locked).then((robot) => {
      if (this.cleanerKey === key) this._cleaner = robot;
    });
  }
  private cleanerEntities: HomeAssistant["entities"];

  /**
   * The sheet of a phone follows the finger (sheet-pull.ts): down shuts it, a slow pull leaves it at that height, up
   * makes it taller.
   */
  private readonly puller = new SheetPull({
    on: () => this.sheetSizer.sheet,
    close: () => this.fire("close"),
    start: () => this.sheetSizer.begin(),
    grow: (px) => this.pullUp(px),
    // much taller than usual: a flick brings it back to half of the stage first
    rests: () => (this.offsetHeight > this.sheetSizer.stage * 0.65 && !this.shortList ? [this.sheetSizer.stage * 0.5] : []),
    rest: (to, left, held) => this.pullRest(to, left, held),
  });

  /** Fewer rows than the sheet has room for: there is no height to choose. */
  private get shortList(): boolean {
    return (this.renderRoot.querySelector<HTMLElement>(".fp3d-rp")?.offsetHeight ?? 0) < this.offsetHeight - 2;
  }

  private pullUp(px: number): void {
    if (px === 0 || !this.shortList) this.sheetSizer.stretch(px);
  }

  /** Let go above the point where it shuts; true: the sheet has its height, there is nothing to spring back. */
  private pullRest(to: number, left: number, held: boolean): boolean {
    if (this.shortList) return false;
    const now = this.offsetHeight;
    if (left > now - 1) {
      // pulled up: it is that tall already
      this.sheetSizer.settle();
      return true;
    }
    if (held && now - left > 24) {
      this.sheetSizer.settle(left);
      // a phone keeps room for a few rows (panel.ts min-height, #776): lower than that it springs back
      if (this.offsetHeight <= left + 2) return true;
      this.sheetSizer.settle(this.offsetHeight);
      return false;
    }
    if (to >= now) return false;
    this.sheetSizer.settle(to);
    glideHeight(this, left, to);
    return true;
  }

  protected updated(changed?: PropertyValues): void {
    this.puller.attach(this.renderRoot.querySelector<HTMLElement>(".fp3d-rp"));
    // what opened stands whole in the sheet, on a low one too
    if (changed?.has("_open") && this._open) this.renderRoot.querySelector('.fp3d-rp-opened, .fp3d-rp-tile:has(> .fp3d-rp-acts [aria-expanded="true"])')?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  // ------------------------------------------------------------------ TVs and printers

  /** Every player of these TVs, the ones not in the plan too. */
  private tvPlayers(tvs: readonly RoomTv[]): Set<string> {
    const key = `${!!this.tvAll}|${tvs.map((tv) => tv.players.join()).join("|")}`;
    if (tvs.length && !this.tvAll) void import("../tv-remote.ts").then((m) => ((this.tvAll = m.tvEntities), (this.presses = m.tvPresses), this.isConnected && m.tvPresses.add(this.onPress), this.requestUpdate()), () => undefined);
    if (this.tvMemo?.key !== key || this.tvMemo.entities !== this.hass.entities) this.tvMemo = { entities: this.hass.entities, key, ids: new Set(tvs.flatMap((tv) => this.tvAll?.(this.hass, tv.players) ?? tv.players)) };
    return this.tvMemo.ids;
  }

  /** Turns a TV fully on or off as its own view does; where nothing here can, the view opens. */
  private async tvPower(tv: RoomTv, on: boolean): Promise<boolean> {
    const m = await import("../tv-remote.ts").catch(() => null);
    const info = m?.tvInfo(this.hass, m.tvPlace(this.hass, this.building, furnitureEntities(this.hass, this.building?.floors ?? []), tv.id), Date.now());
    if (!info?.power || (info.turning ? info.turning === "on" : info.on) === on) {
      this.fire("tv-open", { id: tv.id });
      return false;
    }
    if (info.ask && !(await this.ask(tv.name))) return false;
    const failed = info.pressed();
    this.call(info.power.domain, info.power.service, info.power.data, failed);
    return true;
  }

  private tvTile(tv: RoomTv) {
    return this.tile({
      icon: line(iconPath("media")),
      on: tv.on,
      name: tv.name,
      text: tv.text,
      cls: "fp3d-rp-tv",
      open: () => this.fire("tv-open", { id: tv.id }),
      act: this.readOnly ? nothing : this.power({ key: tv.id, on: tv.turning ? tv.turning === "on" : tv.on, turning: tv.turning, name: tv.name, off: () => this.tvPower(tv, false), turnOn: () => this.tvPower(tv, true) }),
    });
  }

  /** The room's 3D printers with every entity of theirs, so none of them has a line of its own beside the tile. */
  private printers(items: readonly Furniture[]): RoomPrinter[] {
    if (!items.length) return [];
    const live = this.printing;
    if (!live) {
      void import("../printer-live.ts").then((m) => ((this.printing = m), this.requestUpdate()), () => undefined);
      return [];
    }
    const links = furnitureEntities(this.hass, this.floor ? [this.floor] : []);
    return items.flatMap((f) => {
      const e = live.printerEntities(this.hass, links.get(f.id)?.entity ?? f.entity, f.binds);
      if (!e.status || !this.hass.states[e.status]) return [];
      const now = live.printerStateOf(this.hass, e);
      const done = now.progress === null ? "" : ` · ${Math.round(now.progress * 100)} %`;
      return [
        {
          id: e.status,
          name: f.name || furnitureName(this.hass, f.type),
          text: live.printerStatusText(this.hass.states[e.status], (k) => this.t(k)) + done,
          on: now.printing || now.phase === "error",
          light: e.light && !isUnavailable(this.hass.states[e.light]) ? e.light : null,
          ids: Object.values(e).filter((id): id is string => !!id),
        },
      ];
    });
  }

  // ------------------------------------------------------------------ what the room holds

  /** The entities of the room, worked out once per registry, room and floor (every state change draws the panel again). */
  private entities(room: Room) {
    const m = this.memo;
    if (m && m.entities === this.hass.entities && m.floor === this.floor && m.building === this.building && m.room === room) return m;
    const lists = this.floor ? roomPanelEntities(this.hass, this.floor, room, this.building ? roofWindowsOver(this.building, room.id) : []) : { shown: areaEntities(this.hass, room.area_id), more: [] };
    // names given in the plan, and machines behind a plug or a meter
    const own = new Map<string, string>();
    const machines: Machines = new Map();
    const taps = new Map<string, ItemAction>();
    const links = this.floor ? furnitureEntities(this.hass, [this.floor]) : null;
    for (const f of this.floor?.furniture ?? []) {
      const at = links?.get(f.id);
      const id = at?.entity ?? at?.power;
      if (!id || !lists.shown.includes(id)) continue;
      const tap = gestureAction(f.actions ? { actions: f.actions, entity: id } : undefined, "tap");
      if (tap) taps.set(id, tap);
      const machine = runsProgramme(f.type) || itemKind(f.type) === "fridge";
      if (machine) machines.set(id, { power: at!.power });
      const name = f.name || (machine ? furnitureName(this.hass, f.type) : "");
      if (name) own.set(id, name);
    }
    const placed = new Set<string>();
    for (const p of this.floor?.placements ?? []) {
      if (p.name && lists.shown.includes(p.entity_id)) own.set(p.entity_id, p.name);
      placed.add(p.entity_id);
      const tap = gestureAction(p.actions ? { actions: p.actions, entity: p.entity_id } : undefined, "tap");
      if (tap) taps.set(p.entity_id, tap);
    }
    this.nameMemo = null;
    return (this.memo = { entities: this.hass.entities, floor: this.floor, building: this.building, room, ...lists, own, machines, taps, placed });
  }

  protected render() {
    const room = this.room;
    if (!room || !this.hass) return nothing;
    const { shown, more, machines, placed } = this.entities(room);
    // the room's TVs, unless all of a TV is hidden from the list
    const tvs = (this.tvs?.(this.hass, room.id) ?? []).filter((tv) => tv.players.some((id) => !room.hidden?.includes(id)));
    const tvIds = this.tvPlayers(tvs);
    const printers = this.printers((this.floor?.furniture ?? []).filter((f) => isPrinter(f.type) && this.inRoom(f)));
    const layout = room.panel_layout;
    const pins = new Set(layout?.pinned ?? []);
    const isScene = (id: string) => /^(scene|script)\./.test(id);
    const extra = groupByDevice(this.hass, more).map((g) => g.primary).filter((id) => !tvIds.has(id) && !isScene(id));
    // a pinned device of the area shows without "More devices" (#229)
    const hiddenCount = extra.filter((id) => !pins.has(id)).length;
    const ids = this._showAll ? [...shown, ...extra] : [...shown, ...extra.filter((id) => pins.has(id))];
    // an entity placed in the plan but since removed from Home Assistant has no state: left out (the panel threw)
    const live = ids.filter((id) => !!this.hass.states[id] && !tvIds.has(id) && !isScene(id));
    const scenes = [...shown, ...more].filter((id) => isScene(id) && this.hass.states[id]);
    const area = room.area_id ? this.hass.areas?.[room.area_id]?.name : undefined;
    const sheet = roomSheet({ hass: this.hass, ids: live, layout, places: [room.name, area ?? ""], area: room.area_id, tvs, printers, machines, placed, stay: this.stay });
    // the robot that cleans here may live in another room (#648)
    const cleaner = !this.readOnly && this._cleaner && this.hass.states[this._cleaner] ? this._cleaner : null;
    if (cleaner && ![...sheet.top, ...sheet.tiles].some((t) => t.id === cleaner)) {
      sheet.tiles.push({ id: cleaner, kind: "vacuum", ids: [cleaner] });
      sheet.rest.others = sheet.rest.others.filter((t) => t.id !== cleaner);
      sheet.away = sheet.away.filter((id) => id !== cleaner);
    }
    this.stay = { room: room.id, tiles: sheet.tiles.map((t) => t.id), lamps: sheet.lamps.map((l) => l.id) };
    this.nameAll([...new Set([...live, ...scenes, ...(cleaner ? [cleaner] : [])])]);
    const wide = this.wide;
    this.hasCameras = live.some((id) => kindOf(id) === "camera") && (this._folds.has("rest") || this._folds.has("all") || sheet.top.some((t) => t.kind === "camera"));
    const lamps = [...sheet.top.filter((t) => t.kind === "light").map((t): Lamp => ({ id: t.id, bulbs: [] })), ...sheet.lamps];
    const each = joinNumbered(sheet.lamps, (id) => this.name(id));
    const editable = this.canEdit && !this.readOnly && !!room.area_id;
    const editing = editable && this._editing;
    const lights = this.lightsOnly && !editing;
    const says = this.says(sheet, lamps, tvs);
    const empty = !ids.length && !tvs.length && !scenes.length && !cleaner;
    const draw = (t: Tile) => this.tileOf(t, tvs, printers, machines);
    return html`<section class="fp3d-rp ${this.readOnly ? "fp3d-rp-ro" : ""}" aria-label=${room.name}>
      <div
        class="fp3d-rp-grab"
        data-pull
        role="separator"
        aria-orientation="horizontal"
        tabindex="0"
        aria-label=${this.t("room_sheet_hint")}
        title=${this.t("room_sheet_hint")}
        @keydown=${(e: KeyboardEvent) => this.sheetSizer.key(e)}
        @dblclick=${() => this.sheetSizer.reset()}
      ><span aria-hidden="true"></span></div>
      <header class="fp3d-rp-head" data-pull>
        <div>
          <h2 tabindex="-1">${room.name}</h2>
          ${says.length ? html`<p class="fp3d-rp-facts">${says.map((s, i) => html`${i ? " · " : ""}<span class=${s.hot ? "fp3d-rp-hot" : ""}>${s.text}</span>`)}</p>` : nothing}
          ${this.renderHere(room)}
          ${this.readOnly ? html`<p class="fp3d-rp-facts fp3d-rp-ro-note">${this.viewOnly ? `👁 ${this.t("card_view_only")}` : `⏪ ${this.t("tt_readonly")}`}</p>` : nothing}
        </div>
        ${editing ? html`<button class="fp3d-rp-act fp3d-rp-edit" @click=${() => this.toggleEdit()}>${this.t("done")}</button>` : nothing}
        <button class="fp3d-rp-close" aria-label=${this.t("close")} title=${this.t("close")} @click=${() => this.fire("close")}>${line("M6 6l12 12M18 6L6 18", 22)}</button>
      </header>
      <div class="fp3d-rp-body">
        ${this.readOnly ? this.tiles(tvs.map((tv) => this.tvTile(tv))) : nothing}
        <!-- time travel: one disabled fieldset greys out and disables every control inside it, with one tooltip (#210) -->
        <fieldset class="fp3d-rp-controls" ?disabled=${this.readOnly} title=${this.readOnly ? this.t(this.viewOnly ? "card_view_only_hint" : "tt_past_no") : nothing}>
        ${empty ? html`<p class="fp3d-rp-note">${this.t(!this.canEdit ? "panel_empty_viewer" : room.area_id ? "panel_empty" : "panel_no_area")}</p>` : nothing}
        ${editing
          ? html`<h3d-room-list-edit
              .hass=${this.hass}
              .roomId=${room.id}
              .arranged=${this.editList(room)}
              .hiddenIds=${room.hidden ?? []}
              .layout=${layout ?? null}
              .allGroups=${groupOrder(layout)}
              .nameOf=${(id: string) => this.name(id)}
              .iconOf=${(id: string) => {
                const kind = kindOf(id);
                return kind ? iconPath(kind) : null;
              }}
              .t=${(key: I18nKey) => this.t(key)}
            ></h3d-room-list-edit>`
          : lights
          ? html`${this.lights(lamps, sheet.whole)}${each.map((l) => this.lampRow(l))}`
          : html`${this.tiles(sheet.top.map(draw))}
            ${this.lights(lamps, sheet.whole)}
            ${this.sceneRow(scenes, room)}
            ${wide && each.length > 1 ? this.tiles(each.slice(0, LAMP_TILES).map((l) => this.lampTile(l))) : nothing}
            ${this.tiles(sheet.tiles.filter((t) => t.kind !== "tv" || !this.readOnly).map(draw))}
            ${this.sheets?.length && !this.readOnly
              ? html`<div class="fp3d-rp-sheets">
                  ${this.sheets.map((sh) => html`<button class="fp3d-rp-sheet" @click=${() => this.fire("sheet-open", { id: sh.id })}><span aria-hidden="true">${sh.icon}</span>${sh.title}</button>`)}
                </div>`
              : nothing}
            ${wide ? this.everything(sheet, each, hiddenCount) : html`<div class="fp3d-rp-folds">${this.lampFold(each, sheet.lamps)}${this.restFold(sheet, hiddenCount)}</div>`}`}
        </fieldset>
        ${editable && !editing && !lights ? html`<button class="fp3d-rp-quiet fp3d-rp-edit" aria-pressed="false" @click=${() => this.toggleEdit()}>${this.t("panel_edit_list")}</button>` : nothing}
      </div>
      ${(["w", "s", "sw"] as Edge[]).map((edge) => this.renderEdge(edge))}
    </section>`;
  }

  /** Whether an item stands in the room. */
  private inRoom(f: Furniture): boolean {
    return !!this.floor && zonesOf(this.floor).find((r) => r.points.length > 2 && pointInPolygon([f.x, f.z], r.points))?.id === this.room?.id;
  }

  /** How it is in the room, in three parts at most: what is wrong or open, lights, the TV, the climate. */
  private says(sheet: RoomSheet, lamps: Lamp[], tvs: RoomTv[]): { text: string; hot?: boolean }[] {
    const urgent = [...sheet.top, ...sheet.tiles, ...sheet.rest.sensors.map((id): Tile => ({ id, kind: kindOf(id)!, ids: [id] }))].flatMap((t) => {
      const st = this.hass.states[t.id];
      const rank = st && (t.kind === "binary" || t.kind === "lock") ? matters(st, null) : 0;
      return rank >= 2 ? [{ text: `${this.name(t.id)}: ${stateText(this.hass, st!)}`, hot: rank === 3 }] : [];
    });
    urgent.sort((a, b) => Number(b.hot) - Number(a.hot));
    const out: { text: string; hot?: boolean }[] = urgent.slice(0, 1);
    if (urgent.length > 1) out.push({ text: `+${urgent.length - 1}`, hot: urgent[1]!.hot });
    const n = this.lit(lamps).length;
    if (lamps.length) out.push({ text: n === 1 ? this.t("now_lights_one") : n ? this.t("now_lights", { n }) : this.t("now_lights_off") });
    if (tvs.some((tv) => this.hoped(tv.id, tv.on))) out.push({ text: this.t("panel_tv_on") });
    const climates = [...sheet.top, ...sheet.tiles].filter((t) => t.kind === "climate").map((t) => this.hass.states[t.id]!);
    return [...out, ...this.facts(climates).map((text) => ({ text }))].slice(0, 3);
  }

  // ------------------------------------------------------------------ the lights as one

  private lights(lamps: Lamp[], whole: string[]) {
    const ids = lamps.flatMap(bulbsOf);
    if (!ids.length) return nothing;
    const lit = ids.filter((id) => this.hass.states[id]?.state === "on");
    // a room's group that says it is on while no bulb does: "Off" goes to it as well
    const all = lit.length ? lit : whole.filter((id) => this.hass.states[id]?.state === "on");
    const on = this.hoped("lights", all.length > 0);
    const level = lightLevel(this.hass, ids);
    const name = lamps.length === 1 ? this.name(lamps[0]!.id) : this.t("name_all_lights");
    const dim = async (to: number) => {
      if (!(await this.callAll("light", "turn_on", dimTargets(this.hass, ids), { brightness_pct: to }))) return this.requestUpdate();
      this.hope("level", to);
      this.hope("lights", true);
    };
    return html`<div class="fp3d-rp-lights">
      ${level === null
        ? html`<div class="fp3d-rp-plate"><span>${name}</span><b>${this.t(on ? "state_on" : "state_off")}</b></div>`
        : html`<h3d-dim-bar .value=${on ? this.hoped("level", level || 100) : 0} .label=${name} .text=${on ? null : this.t("state_off")} ?disabled=${this.readOnly} @dim=${(e: CustomEvent<{ value: number }>) => void dim(e.detail.value)}></h3d-dim-bar>`}
      ${this.power({
        key: "lights",
        on: all.length > 0,
        name,
        cls: "fp3d-rp-main",
        ids: all,
        off: () => this.callAll("light", "turn_off", all),
        turnOn: () => this.callAll("light", "turn_on", ids),
      })}
    </div>`;
  }

  /** The bulbs that are on, each once: what every count of the house goes by. */
  private lit(lamps: Lamp[]): string[] {
    return [...new Set(lamps.flatMap(bulbsOf))].filter((id) => this.hass.states[id]?.state === "on");
  }

  private lampName(l: Lamp): string {
    return l.name ?? this.name(l.id);
  }

  /** One tap for a lamp or a group of them: off when any of it is on. */
  private lampFlip(l: Lamp): () => void {
    const ids = bulbsOf(l);
    const on = this.hoped(l.id, lampOn(this.hass, l));
    return () => void this.flip(l.id, on, () => this.call("light", on ? "turn_off" : "turn_on", { entity_id: on ? ids.filter((id) => this.hass.states[id]?.state === "on") : ids }));
  }

  /** "45 % · 4 lamps" */
  private lampText(l: Lamp): string {
    const on = this.hoped(l.id, lampOn(this.hass, l));
    const level = on ? this.hoped(`${l.id} level`, lightLevel(this.hass, bulbsOf(l)) ?? 0) : 0;
    const how = level ? `${level} %` : this.t(on ? "state_on" : "state_off");
    return l.bulbs.length > 1 ? `${how} · ${this.t("panel_lamps", { n: l.bulbs.length })}` : how;
  }

  /** A lamp or a group on a wide screen: the whole tile is its switch, bright while it is on; a drag along it dims it. */
  private lampTile(l: Lamp) {
    const on = this.hoped(l.id, lampOn(this.hass, l));
    if (!l.bulbs.length && !this.free(l.id)) return this.tile({ icon: line(iconPath("light")), on, name: this.lampName(l), text: this.lampText(l), open: () => this.openDevice(l.id) });
    const ids = bulbsOf(l);
    const can = dimTargets(this.hass, ids);
    if (can.length) {
      const level = `${l.id} level`;
      const dim = async (to: number) => {
        if (!(await this.askFor(l.id))) return this.requestUpdate();
        this.hope(level, to);
        this.hope(l.id, true);
        this.call("light", "turn_on", { entity_id: can, brightness_pct: to });
      };
      return html`<h3d-dim-bar
        tile
        class="fp3d-rp-tile fp3d-rp-lamp"
        .value=${on ? this.hoped(level, lightLevel(this.hass, ids) || 100) : 0}
        .label=${this.lampName(l)}
        .text=${this.lampText(l)}
        ?disabled=${this.readOnly}
        @flip=${this.lampFlip(l)}
        @dim=${(e: CustomEvent<{ value: number }>) => void dim(e.detail.value)}
      ></h3d-dim-bar>`;
    }
    return html`<button class="fp3d-rp-tile fp3d-rp-lamp" role="switch" aria-checked=${on ? "true" : "false"} aria-label=${this.lampName(l)} @click=${this.lampFlip(l)}>
      <b class="fp3d-rp-name">${this.lampName(l)}</b><span class="fp3d-rp-state">${this.lampText(l)}</span>
    </button>`;
  }

  /** "Each light": the lamps as short rows, one of them open. */
  private lampFold(each: Lamp[], lamps: Lamp[]) {
    if (!each.length) return nothing;
    if (each.length === 1 && !each[0]!.bulbs.length) {
      const { temp, color } = lampParts(this.hass.states[each[0]!.id]!);
      // one lamp that is only dimmed has nothing more to show
      return temp || color ? this.fold("lights", this.t("color"), "", () => this.lampBody(each[0]!, true)) : nothing;
    }
    const on = this.lit(lamps).length;
    const off = new Set(lamps.flatMap(bulbsOf)).size - on;
    const count = [on ? this.t("panel_n_on", { n: on }) : "", off ? this.t("panel_n_off", { n: off }) : ""].filter(Boolean).join(" · ");
    return this.fold("lights", this.t("panel_each_light"), count, () => each.map((l) => this.lampRow(l)));
  }

  private lampRow(l: Lamp, inner = false): TemplateResult {
    const st = this.hass.states[l.id]!;
    const on = this.hoped(l.id, lampOn(this.hass, l));
    const level = on ? lightLevel(this.hass, bulbsOf(l)) : null;
    const name = this.lampName(l);
    const parts = lampParts(st);
    const more = !inner && (parts.dim || parts.temp || parts.color || l.bulbs.length > 0);
    return this.row({
      id: l.id,
      icon: line(iconPath("light"), 22),
      on,
      name: l.bulbs.length > 1 ? `${name} (${l.bulbs.length})` : name,
      text: level ? `${level} %` : "",
      act: l.bulbs.length || this.free(l.id) ? this.toggle(name, on, this.lampFlip(l), isUnavailable(st)) : nothing,
      body: more ? () => this.lampBody(l) : undefined,
      press: () => this.openDevice(l.id),
    });
  }

  /** The controls of one lamp: how bright, how warm, which colour; of a group its bulbs as well. */
  private lampBody(l: Lamp, noDim = false) {
    const st = this.hass.states[l.id]!;
    const a = st.attributes;
    const ids = bulbsOf(l);
    const on = lampOn(this.hass, l);
    const name = this.lampName(l);
    const { dim, temp, color } = lampParts(st);
    const kMin = (a.min_color_temp_kelvin as number | undefined) ?? 2200;
    const kMax = (a.max_color_temp_kelvin as number | undefined) ?? 6500;
    const set = async (data: Record<string, unknown>) => (await this.askFor(l.id)) && this.call("light", "turn_on", { entity_id: ids.length === 1 ? ids[0] : ids, ...data });
    const level = `${l.id} level`;
    return html`<div class="fp3d-rp-body-of">
      ${dim && !noDim
        ? html`<h3d-dim-bar .value=${on ? this.hoped(level, lightLevel(this.hass, ids) || 100) : 0} .label=${this.t("brightness")} .about=${name} .text=${on ? null : this.t("state_off")} ?disabled=${this.readOnly} @dim=${(e: CustomEvent<{ value: number }>) => (this.hope(level, e.detail.value), void set({ brightness_pct: e.detail.value }))}></h3d-dim-bar>`
        : nothing}
      ${temp
        ? html`<input
            class="fp3d-rp-warmth"
            type="range"
            aria-label="${name}: ${this.t("color_temp")}"
            title=${this.t("color_temp")}
            min=${kMin}
            max=${kMax}
            step="50"
            .value=${String((a.color_temp_kelvin as number | undefined) ?? kMin)}
            @change=${(e: Event) => void set({ color_temp_kelvin: Number((e.target as HTMLInputElement).value) })}
          />`
        : nothing}
      ${color
        ? html`<div class="fp3d-rp-swatches" role="group" aria-label="${name}: ${this.t("color")}">
            ${SWATCHES.map(([key, c]) => html`<button class="fp3d-rp-swatch" style="--c: rgb(${c.join(",")})" title=${this.t(key)} aria-label=${this.t(key)} @click=${() => void set({ rgb_color: c })}></button>`)}
          </div>`
        : nothing}
      ${l.bulbs.length ? html`<div class="fp3d-rp-inner">${l.bulbs.map((id) => this.lampRow({ id, bulbs: [] }, true))}</div>` : nothing}
    </div>`;
  }

  // ------------------------------------------------------------------ scenes

  private sceneRow(ids: string[], room: Room) {
    if (!ids.length || this.readOnly) return nothing;
    const all = this._folds.has("scenes");
    const list = all ? ids : firstScenes(this.hass, ids, SCENES, room.panel_layout);
    return html`<div class="fp3d-rp-scenes ${all ? "fp3d-rp-all" : ""}" role="group" aria-label=${this.t("strip_scenes")}>
      ${list.map((id) => this.sceneButton(this.hass.states[id]!))}
      ${ids.length > SCENES
        ? html`<button class="fp3d-rp-scene fp3d-rp-dots" aria-expanded=${all ? "true" : "false"} aria-label=${this.t("panel_all_scenes")} title=${this.t("panel_all_scenes")} @click=${() => this.setFold("scenes", !all)}>${line(all ? "M6 15l6-6 6 6" : DOTS, 22)}</button>`
        : nothing}
    </div>`;
  }

  private sceneButton(st: HassEntity) {
    const id = st.entity_id;
    const run = async () => {
      if (this.twice(id) || !(await this.askFor(id))) return;
      this.call(kindOf(id) === "scene" ? "scene" : "script", "turn_on", { entity_id: id });
      this._fired = id;
      setTimeout(() => this._fired === id && (this._fired = null), 600);
    };
    // "unknown" is a scene that nobody used yet
    return html`<button class="fp3d-rp-scene ${this._fired === id ? "fp3d-rp-fired" : ""}" ?disabled=${st.state === "unavailable"} title=${this.name(id)} @click=${run}><span>${this.name(id)}</span></button>`;
  }

  // ------------------------------------------------------------------ tiles

  private tiles(list: unknown[]) {
    return list.length ? html`<div class="fp3d-rp-tiles">${list}</div>` : nothing;
  }

  /** A device: a tap on it opens it, its one button acts at once. `body`: what stands under it, over the whole width. */
  private tile(o: { icon: TemplateResult; on?: boolean; hot?: boolean; name: string; text: string; cls?: string; open?: () => void; expanded?: boolean; act?: unknown; wide?: boolean; body?: unknown }) {
    const words = html`<span class="fp3d-rp-icon ${o.on ? "fp3d-rp-on" : ""}">${o.icon}</span><b class="fp3d-rp-name">${o.name}</b>${o.text ? html`<span class="fp3d-rp-state">${o.text}</span>` : nothing}`;
    return html`<div class="fp3d-rp-tile ${o.cls ?? ""} ${o.wide || o.body ? "fp3d-rp-wide" : ""} ${o.hot ? "fp3d-rp-alarm" : ""}">
      ${o.open ? html`<button class="fp3d-rp-face" aria-expanded=${o.expanded === undefined ? nothing : o.expanded ? "true" : "false"} @click=${o.open}>${words}</button>` : html`<div class="fp3d-rp-face">${words}</div>`}
      ${o.act && o.act !== nothing ? html`<div class="fp3d-rp-acts">${o.act}</div>` : nothing}
      ${o.body ?? nothing}
    </div>`;
  }

  private button(label: string, name: string, press: () => void) {
    return html`<button class="fp3d-rp-act" aria-label="${name}: ${label}" @click=${() => !this.readOnly && press()}>${label}</button>`;
  }

  private tileOf(t: Tile, tvs: RoomTv[], printers: RoomPrinter[], machines: Machines): unknown {
    if (t.kind === "tv") return this.tvTile(tvs.find((x) => x.id === t.id)!);
    const st = this.hass.states[t.id]!;
    const open = this.readOnly ? undefined : () => this.openDevice(t.id);
    if (t.kind === "printer") {
      const p = printers.find((x) => x.id === t.id)!;
      const lit = !!p.light && this.hoped(p.light, this.hass.states[p.light]!.state === "on");
      const act = p.light
        ? html`<button class="fp3d-rp-act" aria-pressed=${lit ? "true" : "false"} aria-label="${p.name}: ${this.t("name_light")}" @click=${() => void this.flip(p.light!, lit, () => this.call("light", lit ? "turn_off" : "turn_on", { entity_id: p.light }))}>${this.t("name_light")}</button>`
        : nothing;
      return this.tile({ icon: line(PRINTER), on: p.on, name: p.name, text: p.text, open, act });
    }
    if (t.kind === "camera") return html`<div class="fp3d-rp-wide">${this.cameraTile(st)}</div>`;
    if (t.kind === "covers") return this.blindsTile(t);
    if (t.kind === "climate") return this.heatTile(st, open);
    const name = this.name(t.id);
    return this.tile({ ...this.lookOf(t, machines), name, open, act: isUnavailable(st) ? nothing : this.actOf(t, name, machines) });
  }

  /** A device's icon and words. */
  private lookOf(t: Tile, machines?: Machines): { icon: TemplateResult; on: boolean; hot: boolean; text: string } {
    const st = this.hass.states[t.id]!;
    const kind = t.kind as DeviceKind;
    const urgent = matters(st, null);
    const w = drawOf(this.hass, t.id, machines);
    const machine = machines?.has(t.id);
    const runs = w !== null && w >= RUNNING_W;
    let text = this.stateOf(st);
    let on = isActive(st);
    if (kind === "cover") text = this.blindText(st);
    else if (kind === "vacuum" || kind === "mower") text = this.robotText(st);
    else if (machine && w !== null) {
      text = runs ? `${this.t("panel_running")} · ${formatNumber(this.hass, w, 0)} W` : this.t(st.state === "off" ? "state_off" : "panel_ready");
      on = runs;
    } else if (kind === "switch" && runs) text = `${this.t("state_on")} · ${formatNumber(this.hass, w!, 0)} W`;
    if (kind === "cover" || kind === "vacuum") on = urgent > 0;
    const icon = machine ? WASHER : kind === "media" ? SPEAKER : ((kind === "sensor" || kind === "binary") && readingIcon(st.attributes.device_class)) || iconPath(kind);
    return { icon: line(icon), on, hot: urgent === 3, text };
  }

  /** A device's one button; nothing where its own page is the place for it. */
  private actOf(t: Tile, name: string, machines?: Machines): unknown {
    const id = t.id;
    const st = this.hass.states[id]!;
    const domain = id.slice(0, id.indexOf("."));
    const kind = t.kind as DeviceKind;
    if (kind === "cover") return this.blindButton(st, name);
    if (kind === "vacuum" || kind === "mower") return this.robotButton(st, name);
    if (kind === "media") {
      const plays = st.state === "playing" || st.state === "buffering";
      if (!plays && st.state !== "paused") return nothing;
      const now = this.hoped(id, plays);
      return this.button(this.t(now ? "panel_pause" : "panel_play"), name, () => void this.flip(id, now, () => this.call("media_player", now ? "media_pause" : "media_play", { entity_id: id })));
    }
    if (kind === "lock") {
      const free = this.hoped(id, st.state === "unlocked" || st.state === "open");
      return this.button(this.t(free ? "car_lock_btn" : "car_unlock_btn"), name, async () => {
        // to unlock always asks: a thumb beside a tile must not open the house
        if (this.twice(id) || !(free ? await this.askFor(id) : await this.ask(name))) return;
        this.hope(id, !free);
        this.call("lock", free ? "lock" : "unlock", { entity_id: id });
      });
    }
    if (kind === "valve") {
      const shut = st.state === "closed";
      return this.button(this.t(shut ? "cover_open" : "cover_close"), name, async () => (await this.askFor(id)) && this.call("valve", shut ? "open_valve" : "close_valve", { entity_id: id }));
    }
    if (kind === "button") return this.button(this.t("device_press"), name, async () => (await this.askFor(id)) && this.call(domain, "press", { entity_id: id }));
    if (kind === "light" || TOGGLE_KINDS.has(kind)) {
      // a machine at work keeps its power; what must stay on is switched in its own sheet, after a question
      if (!this.free(id) || (machines?.has(id) && (drawOf(this.hass, id, machines) ?? 0) >= RUNNING_W)) return nothing;
      const own = this.ownTap(id);
      const may = async (to: "turn_on" | "turn_off") => {
        if (own) return own();
        if (!(await this.askFor(id))) return false;
        this.call(domain, to, { entity_id: id });
        return true;
      };
      return this.power({ key: id, on: st.state === "on", name, ids: own ? undefined : [id], off: () => may("turn_off"), turnOn: () => may("turn_on") });
    }
    return nothing;
  }

  // ---- robots

  private robotText(st: HassEntity): string {
    const key = `dp_vac_${st.state}` as I18nKey;
    const own = this.t(key);
    return own === key ? stateText(this.hass, st) : own;
  }

  /** "Clean" sends the robot to this room where it knows it (#648), else on its own round; at work it can be paused. */
  private robotButton(st: HassEntity, name: string) {
    const id = st.entity_id;
    const domain = id.slice(0, id.indexOf("."));
    if (/clean|mowing|returning/.test(st.state)) return this.button(this.t("panel_pause"), name, () => !this.twice(id) && this.call(domain, "pause", { entity_id: id }));
    const area = this.room?.area_id;
    if (id === this._cleaner && area) {
      const c = cleanRoomCall(id, area);
      return html`<button class="fp3d-rp-act fp3d-rp-clean" title=${this.t("room_clean_with", { name })} aria-label="${name}: ${this.t("room_clean")}" @click=${() => !this.readOnly && !this.twice(id) && this.call(c.domain, c.service, c.data)}>${this.t("panel_clean")}</button>`;
    }
    return this.button(this.t(st.state === "paused" ? "dp_vac_resume" : "dp_vac_start"), name, () => !this.twice(id) && this.call(domain, domain === "vacuum" ? "start" : "start_mowing", { entity_id: id }));
  }

  // ---- blinds

  private blindText(st: HassEntity): string {
    const at = st.attributes.current_position;
    if (typeof at !== "number" || /^(opening|closing)$/.test(st.state)) return this.stateOf(st);
    return at <= 0 ? this.t("state_closed") : at >= 100 ? this.t("state_open") : this.t("panel_open_pct", { n: Math.round(at) });
  }

  private blindButton(st: HassEntity, name: string) {
    const id = st.entity_id;
    const c = coverControls(st);
    if (/^(opening|closing)$/.test(st.state) && c.stop) return this.button(this.t("cover_stop"), name, () => this.call("cover", "stop_cover", { entity_id: id }));
    const at = st.attributes.current_position;
    const shut = typeof at === "number" ? at <= 0 : st.state === "closed";
    const whole = shut ? c.open : c.close;
    if (!whole && !(shut ? c.tiltOpen : c.tiltClose)) return nothing;
    // slats that only tilt are turned
    const service = `${shut ? "open" : "close"}_cover${whole ? "" : "_tilt"}`;
    return this.button(this.t(shut ? "cover_open" : "cover_close"), name, async () => !this.twice(id) && (await this.askFor(id)) && this.call("cover", service, { entity_id: id }));
  }

  /** All blinds of the room in one: open and close them together, a tap shows each of them. */
  private blindsTile(t: Tile) {
    const list = t.ids.map((id) => this.hass.states[id]!).filter(Boolean);
    const open = list.filter((st) => (typeof st.attributes.current_position === "number" ? st.attributes.current_position > 0 : st.state !== "closed")).length;
    const text = !open ? this.t("state_closed") : open === list.length ? this.t("state_open") : this.t("panel_open_of", { n: open, all: list.length });
    const name = this.t("nav_covers");
    const shown = this._folds.has("covers");
    // a window motor is no blind: it moves on its own row only
    const motors = windowMotors(this.building?.floors ?? [], this.building?.settings.roof?.windows);
    const all = (service: "open_cover" | "close_cover") =>
      void this.callAll(
        "cover",
        service,
        list.filter((c) => !motors.has(c.entity_id) && !isUnavailable(c) && (service === "open_cover" ? coverControls(c).open : coverControls(c).close)).map((c) => c.entity_id),
      );
    return this.tile({
      icon: line(iconPath("cover")),
      name,
      text,
      wide: true,
      open: () => this.setFold("covers", !shown),
      expanded: shown,
      act: html`${this.button(this.t("cover_open"), name, () => all("open_cover"))}${this.button(this.t("cover_close"), name, () => all("close_cover"))}`,
      body: shown ? html`<div class="fp3d-rp-inner">${list.map((st) => this.row({ id: st.entity_id, icon: line(iconPath("cover"), 22), name: this.name(st.entity_id), text: this.blindText(st), body: () => this.coverRow(st) }))}</div>` : undefined,
    });
  }

  /** A blind's own controls: only the buttons and sliders its supported_features allow (#243, coverControls). */
  private coverRow(st: HassEntity) {
    const a = st.attributes;
    const c = coverControls(st);
    const id = st.entity_id;
    const na = isUnavailable(st);
    const button = (label: I18nKey, service: string, ask = false) =>
      html`<button class="fp3d-btn fp3d-rp-small" ?disabled=${na} @click=${async () => (!ask || (await this.askFor(id))) && this.call("cover", service, { entity_id: id })}>${this.t(label)}</button>`;
    // "Invert slats" on the blind's window (#453): its slats' tilt is shown and sent the other way round
    const inv = slatsInverted(this.building, id);
    const slider = (label: I18nKey, value: number, service: string, key: string, turn: (v: number) => number = (v) => v) => {
      const was = value;
      return html`<label class="fp3d-rp-slider"
        ><span>${this.t(label)}</span>
        <input
          type="range"
          aria-label="${this.name(id)}: ${this.t(label)}"
          min="0"
          max="100"
          ?disabled=${na}
          .value=${String(value)}
          @change=${(e: Event) => void this.moveSlider(e, id, was, (to) => this.call("cover", service, { entity_id: id, [key]: turn(to) }))}
      /></label>`;
    };
    return html`<div class="fp3d-rp-body-of">
      <div class="fp3d-rp-buttons">
        ${c.open ? button("cover_open", "open_cover", true) : nothing}${c.stop ? button("cover_stop", "stop_cover") : nothing}${c.close ? button("cover_close", "close_cover", true) : nothing}
      </div>
      ${c.position ? slider("position", a.current_position as number, "set_cover_position", "position") : nothing}
      ${c.tiltOpen || c.tiltStop || c.tiltClose
        ? html`<div class="fp3d-rp-buttons">
            ${c.tiltOpen ? button("cover_tilt_open", "open_cover_tilt", true) : nothing}${c.tiltStop ? button("cover_stop", "stop_cover_tilt") : nothing}${c.tiltClose ? button("cover_tilt_close", "close_cover_tilt", true) : nothing}
          </div>`
        : nothing}
      ${c.tiltPosition ? slider("cover_tilt", slatTilt(st, inv) ?? 0, "set_cover_tilt_position", "tilt_position", (v) => (inv ? 100 - v : v)) : nothing}
    </div>`;
  }

  // ---- heating

  /** The heating: its button is the temperature it is set to; it opens the degrees, one tap each. */
  private heatTile(st: HassEntity, open?: () => void) {
    const a = st.attributes;
    const id = st.entity_id;
    const unit = tempUnit(this.hass);
    const num = (v: number) => formatNumber(this.hass, v, Number.isInteger(v) ? 0 : 1);
    const name = this.name(id);
    const now = typeof a.current_temperature === "number" ? this.t("panel_now", { value: `${num(a.current_temperature)} ${unit}` }) : this.stateOf(st);
    const set = typeof a.temperature === "number" ? this.hoped(`${id} set`, a.temperature) : null;
    const modes = (a.hvac_modes as string[] | undefined) ?? [];
    const off = st.state === "off";
    const min = (a.min_temp as number | undefined) ?? 5;
    const max = (a.max_temp as number | undefined) ?? 30;
    const step = (a.target_temp_step as number | undefined) ?? 0.5;
    const opened = this._open === id;
    const to = async (v: number) => {
      if (!(await this.askFor(id))) return;
      const temperature = Math.min(max, Math.max(min, Number((Math.round(v / step) * step).toFixed(2))));
      this.hope(`${id} set`, temperature, HOPE_HEAT_MS);
      // a heating that is off warms nothing: a degree chosen turns it on
      const on = off ? modes.find((m) => ["heat", "auto", "heat_cool"].includes(m)) : undefined;
      this.call("climate", "set_temperature", { entity_id: id, temperature, ...(on ? { hvac_mode: on } : {}) });
    };
    if (isUnavailable(st) || (set === null && modes.length < 2)) return this.tile({ icon: line(iconPath("climate")), name, text: now, open });
    const act = html`<button class="fp3d-rp-act" aria-expanded=${opened ? "true" : "false"} aria-label="${name}: ${this.t("target_temp")}${set === null ? "" : ` ${num(set)} ${unit}`}" @click=${() => (this._open = opened ? null : id)}>
      ${off || set === null ? this.stateLabel(st.state) : `${num(set)}°`}
    </button>`;
    const body = html`<div class="fp3d-rp-heat">
      ${set !== null
        ? html`<div class="fp3d-rp-stepper">
              <button class="fp3d-rp-act" aria-label="${name}: ${this.t("temp_down")}" @click=${() => void to(set - step)}>−</button>
              <span aria-live="polite">${num(set)}<small>${unit}</small></span>
              <button class="fp3d-rp-act" aria-label="${name}: ${this.t("temp_up")}" @click=${() => void to(set + step)}>+</button>
            </div>
            <div class="fp3d-rp-warm" role="group" aria-label=${this.t("target_temp")}>
              ${warmSteps(unit, min, max, st.state === "cool").map((v) => html`<button class="fp3d-rp-act" aria-pressed=${!off && set === v ? "true" : "false"} aria-label="${v} ${unit}" @click=${() => void to(v)}>${v}°</button>`)}
            </div>`
        : nothing}
      ${modes.length > 1
        ? html`<div class="fp3d-rp-chips">
            ${modes.map((m) => html`<button class="fp3d-chip" aria-pressed=${st.state === m ? "true" : "false"} @click=${async () => (await this.askFor(id)) && this.call("climate", "set_hvac_mode", { entity_id: id, hvac_mode: m })}>${this.stateLabel(m)}</button>`)}
          </div>`
        : nothing}
    </div>`;
    return this.tile({ icon: line(iconPath("climate")), on: /^(heating|cooling|preheating|drying)$/.test(String(a.hvac_action ?? "")), name, text: now, open, act, body: opened ? body : undefined });
  }

  /** Header facts: the room's temperature and humidity from its climate sensors (chosen or automatic). */
  private facts(climates: HassEntity[]): string[] {
    const out: string[] = [];
    const room = this.room!;
    const value = (key: "temperature" | "humidity", fallbackUnit: string) => {
      const v = roomClimateValue(this.hass, this.floor, room, key);
      if (v === null) return null;
      if (key === "temperature") return `${formatNumber(this.hass, fromCelsius(this.hass, v), 1)} ${tempUnit(this.hass)}`;
      const first = roomClimateSensors(this.hass, this.floor, room, key)[0];
      const unit = (this.hass.states[first]?.attributes.unit_of_measurement as string | undefined) ?? fallbackUnit;
      return `${formatNumber(this.hass, v, 1)} ${unit}`;
    };
    const climateTemp = climates.find((c) => typeof c.attributes.current_temperature === "number");
    const temp = value("temperature", "°C");
    if (temp) out.push(temp);
    else if (climateTemp && room.climate?.temperature !== "none") out.push(`${formatNumber(this.hass, climateTemp.attributes.current_temperature as number, 1)} ${tempUnit(this.hass)}`);
    // a lone "34 %" would not say what it is
    const hum = out.length ? value("humidity", "%") : null;
    if (hum) out.push(hum);
    return out;
  }

  /**
   * The state text of a row: left out when the room says so (D154) or when a device that is not a
   * sensor only reports "unknown" (covers without position feedback).
   */
  private stateOf(st: HassEntity, text = stateText(this.hass, st)): string {
    if (this.room?.no_state?.includes(st.entity_id)) return "";
    const kind = kindOf(st.entity_id);
    if (st.state === "unknown" && kind !== "sensor" && kind !== "binary") return "";
    return text;
  }

  private stateLabel(state: string): string {
    const key = `state_${state}` as I18nKey;
    const s = this.t(key);
    return s === key ? state : s;
  }

  // ------------------------------------------------------------------ lines that open

  private setFold(key: string, open: boolean): void {
    if (this._folds.has(key) === open) return;
    const next = new Set(this._folds);
    if (open) next.add(key);
    else next.delete(key);
    this._folds = next;
    this._open = null;
  }

  /** One line; what is behind it is drawn only while it is open. (It is no button: it opens in time travel too.) */
  private fold(key: string, title: string, count: string, body: () => unknown) {
    const open = this._folds.has(key);
    return html`<details class="fp3d-rp-fold fp3d-rp-fold-${key}" .open=${open} @toggle=${(e: Event) => this.setFold(key, (e.currentTarget as HTMLDetailsElement).open)}>
      <summary><span>${title}</span>${count ? html`<small>${count}</small>` : nothing}<i aria-hidden="true">${line(CHEVRON, 18)}</i></summary>
      ${open ? body() : nothing}
    </details>`;
  }

  /** A device in one short line. `body`: its controls, open under it one at a time; else a tap opens the device. */
  private row(o: { id: string; icon: TemplateResult; on?: boolean; hot?: boolean; name: string; text: string; act?: unknown; body?: () => unknown; press?: () => void; cls?: string }): TemplateResult {
    const open = !!o.body && this._open === o.id;
    const press = o.body ? () => (this._open = open ? null : o.id) : () => !this.readOnly && o.press?.();
    return html`<div class="fp3d-rp-item ${open ? "fp3d-rp-opened" : ""}">
      <div class="fp3d-rp-row ${o.cls ?? ""}">
        <button class="fp3d-rp-line" aria-expanded=${o.body ? (open ? "true" : "false") : nothing} @click=${press}>
          <span class="fp3d-rp-icon ${o.on ? "fp3d-rp-on" : ""} ${o.hot ? "fp3d-rp-hot" : ""}">${o.icon}</span><span class="fp3d-rp-name">${o.name}</span>${o.text ? html`<span class="fp3d-rp-state ${o.hot ? "fp3d-rp-hot" : ""}">${o.text}</span>` : nothing}
        </button>
        ${o.act ?? nothing}
      </div>
      ${open ? o.body!() : nothing}
    </div>`;
  }

  /** The last line of a phone: cameras, what rests, sensors, what is not reachable, and what else the area has. */
  private restFold(sheet: RoomSheet, more: number) {
    const { cameras, others, sensors } = sheet.rest;
    const n = sheet.away.length;
    const parts = [
      cameras.length ? this.t(cameras.length === 1 ? "name_camera" : "panel_cameras") : "",
      others.some((t) => t.kind === "media") ? this.t("panel_speakers") : "",
      others.some((t) => t.kind !== "media") ? this.t("panel_switches") : "",
      sensors.length ? this.t("panel_sensors") : "",
    ].filter(Boolean);
    if (!parts.length && !n && !more) return nothing;
    const title = [...parts.slice(0, n ? 2 : 3), n ? this.t("panel_away", { n }) : ""].filter(Boolean).join(" · ") || this.t("panel_more", { n: more });
    return this.fold("rest", title, "", () => this.restRows(sheet, more));
  }

  private restRows(sheet: RoomSheet, more: number) {
    const n = sheet.away.length;
    return html`${sheet.rest.cameras.map((id) => this.cameraTile(this.hass.states[id]!, sheet.sees.get(id)))}
      ${sheet.rest.others.map((t) => this.otherRow(t))}
      ${sheet.rest.sensors.map((id) => this.sensorRow(this.hass.states[id]!))}
      ${n ? html`<h3>${this.t("panel_away", { n })}</h3>${sheet.away.map((id) => this.awayRow(id))}` : nothing}
      ${more ? html`<button class="fp3d-rp-quiet fp3d-rp-more" @click=${() => (this._showAll = !this._showAll)}>${this._showAll ? this.t("panel_less") : this.t("panel_more", { n: more })}</button>` : nothing}`;
  }

  /** The one button of a wide screen for all the room has: each lamp with its colours, then the rest. */
  private everything(sheet: RoomSheet, each: Lamp[], more: number) {
    const { cameras, others, sensors } = sheet.rest;
    const rest = cameras.length + others.length + sensors.length + sheet.away.length;
    const lamps = each.length > 1 || each.some((l) => l.bulbs.length || lampParts(this.hass.states[l.id]!).temp || lampParts(this.hass.states[l.id]!).color) ? each : [];
    const n = lamps.length + rest;
    if (!n && !more) return nothing;
    return html`<div class="fp3d-rp-folds fp3d-rp-every">
      ${this.fold("all", this.t("panel_everything", { n: n || more }), "", () => html`${lamps.length ? html`<h3>${this.t("panel_lights")}</h3>${lamps.map((l) => this.lampRow(l))}` : nothing}${rest - sheet.away.length > 0 && lamps.length ? html`<h3>${this.t("panel_other")}</h3>` : nothing}${this.restRows(sheet, more)}`)}
    </div>`;
  }

  /** What rests, in a line with its switch or button. */
  private otherRow(t: Tile) {
    const st = this.hass.states[t.id]!;
    const kind = t.kind as DeviceKind;
    const name = this.name(t.id);
    const { icon, on, text } = this.lookOf(t);
    const switches = TOGGLE_KINDS.has(kind);
    const now = this.hoped(t.id, st.state === "on");
    const act = switches ? !this.free(t.id) ? nothing : this.toggle(name, now, () => void this.flip(t.id, now, () => this.call(t.id.slice(0, t.id.indexOf(".")), now ? "turn_off" : "turn_on", { entity_id: t.id }))) : this.actOf(t, name);
    return this.row({ id: t.id, icon, on, name, text: switches && this.free(t.id) ? "" : text, act, press: () => this.openDevice(t.id) });
  }

  private sensorRow(st: HassEntity) {
    const kind = kindOf(st.entity_id)!;
    return this.row({
      id: st.entity_id,
      icon: line(((kind === "sensor" || kind === "binary") && readingIcon(st.attributes.device_class)) || iconPath(kind), 22),
      on: kind === "binary" ? st.state === "on" : kind !== "sensor" && isActive(st),
      hot: matters(st, null) === 3,
      name: this.name(st.entity_id),
      text: this.stateOf(st),
      press: () => this.openDevice(st.entity_id),
    });
  }

  private awayRow(id: string) {
    return this.row({ id, icon: line(iconPath(kindOf(id) ?? "sensor"), 22), name: this.name(id), text: "", cls: "fp3d-rp-away", press: () => this.openDevice(id) });
  }

  /** Camera snapshot (refreshed while it shows), whole, with its name under it; a tap opens Home Assistant's own view of the camera (#844). */
  private cameraTile(st: HassEntity, sees: readonly string[] = []) {
    const picture = st.attributes.entity_picture as string | undefined;
    // a changing query parameter makes the browser fetch a fresh snapshot (not for inline pictures)
    const src = picture && !isUnavailable(st) ? (picture.startsWith("data:") ? picture : `${picture}${picture.includes("?") ? "&" : "?"}fp3d=${this._tick}`) : null;
    const placed = this.floor?.placements.some((p) => p.entity_id === st.entity_id);
    const name = this.name(st.entity_id);
    // time travel: there is no live view or camera to go to, so the picture is no button and "look through" is gone (#210)
    return html`<figure class="fp3d-rp-camera-wrap">
      ${whole({
        src,
        cls: "fp3d-rp-camera",
        alt: name,
        inner: html`${src ? nothing : html`<span class="fp3d-rp-note">${stateText(this.hass, st)}</span>`}${this.readOnly
          ? nothing
          : html`<button class="open" title=${this.t("camera_live")} aria-label="${name}: ${this.t("camera_live")}" @click=${() => openMoreInfo(this, st.entity_id)}></button>`}`,
      })}
      <figcaption>
        <span class="fp3d-rp-name">${name}${sees.some((id) => this.hass.states[id]?.state === "on") ? html`<span class="fp3d-rp-state"> · ${this.t("detect_motion")}</span>` : nothing}</span>
        ${placed && !this.noLook && !this.readOnly ? html`<button class="fp3d-rp-act fp3d-rp-look" @click=${() => this.fire("camera-look", { entity: st.entity_id })}>${this.t("through_camera")}</button>` : nothing}
      </figcaption>
    </figure>`;
  }

  /** An edge or the corner to drag (arrow keys too); a double click puts the size back (#267). */
  private renderEdge(edge: Edge) {
    return html`<div
      class="fp3d-rz fp3d-rz-${edge}"
      role="separator"
      tabindex="0"
      aria-label=${this.t("room_resize_hint")}
      title=${this.t("room_resize_hint")}
      @pointerdown=${(e: PointerEvent) => this.resizer.begin(e, edge)}
      @pointermove=${(e: PointerEvent) => this.resizer.move(e)}
      @pointerup=${() => this.resizer.end()}
      @pointercancel=${() => this.resizer.end()}
      @keydown=${(e: KeyboardEvent) => this.resizer.key(e, edge)}
      @dblclick=${() => this.resizer.reset()}
    ></div>`;
  }

  /** Opens "Edit list" (its chunk loads the first time) or closes it (#229). */
  private toggleEdit(): void {
    if (this._editing) {
      this._editing = false;
      return;
    }
    void import("./listedit.ts").then(() => (this._editing = true));
  }

  /** What "Edit list" lists: what the panel can show, hidden entities and every scene too (#229). */
  private editList(room: Room): ArrangedPanel {
    const open = { ...room, hidden: [] };
    const { shown, more } = this.floor ? roomPanelEntities(this.hass, this.floor, open, this.building ? roofWindowsOver(this.building, room.id) : []) : { shown: areaEntities(this.hass, room.area_id), more: [] };
    const keep = new Set([...(room.hidden ?? []), ...(room.panel_layout?.pinned ?? [])]);
    const extra = groupByDevice(this.hass, more)
      .map((g) => g.primary)
      .filter((id) => this._showAll || keep.has(id));
    const scenes = more.filter((id) => /^(scene|script)\./.test(id));
    return arrangePanel([...new Set([...shown, ...extra, ...scenes])].filter((id) => !!this.hass.states[id]), kindOf, room.panel_layout);
  }

  private fire(type: string, detail?: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  static styles = [
    tokens,
    controls,
    wholeCss,
    css`
      :host {
        display: block;
      }
      /* a size set by dragging an edge (#267): the card fills the host's height */
      :host([sized]) .fp3d-rp {
        height: 100%;
      }
      .fp3d-rz {
        position: absolute;
        z-index: 2;
        touch-action: none;
      }
      .fp3d-rz-w {
        left: 0;
        top: 18px;
        bottom: 18px;
        width: 8px;
        cursor: ew-resize;
      }
      .fp3d-rz-s {
        left: 18px;
        right: 18px;
        bottom: 0;
        height: 8px;
        cursor: ns-resize;
      }
      .fp3d-rz-sw {
        left: 0;
        bottom: 0;
        width: 18px;
        height: 18px;
        cursor: nesw-resize;
      }
      .fp3d-rz:hover,
      .fp3d-rz:focus-visible {
        background: var(--fp3d-accent);
        opacity: 0.45;
      }
      /* the sheet's grab bar (#353): phones and portrait tablets only */
      .fp3d-rp-grab {
        display: none;
      }
      /* a sheet (phones, portrait tablets) has no edges to drag: its grab bar sets its height (#353) */
      @container fp3d ((max-width: 700px) or ((orientation: portrait) and (max-width: 1000px))) {
        /* tells the size controllers this is a sheet (float-panel.ts isSheet) */
        :host {
          --fp3d-sheet: 1;
        }
        .fp3d-rz {
          display: none;
        }
        .fp3d-rp-grab {
          display: flex;
          justify-content: center;
          align-items: center;
          flex: none;
          height: 22px;
          cursor: ns-resize;
          touch-action: none;
        }
        .fp3d-rp-grab span {
          width: 40px;
          height: 5px;
          border-radius: 3px;
          background: var(--fp3d-muted);
          opacity: 0.6;
        }
        .fp3d-rp-grab:focus-visible {
          outline: 2px solid var(--fp3d-accent);
          outline-offset: -2px;
        }
        .fp3d-rp-head {
          touch-action: none;
        }
      }
      .fp3d-rp {
        position: relative;
        /* the host may be pointer-events: none so the 3D view stays usable around the panel */
        pointer-events: auto;
        display: flex;
        flex-direction: column;
        max-height: 100%;
        background: var(--fp3d-chrome-solid);
        border: 1px solid var(--fp3d-line);
        border-radius: 18px 18px var(--fp3d-rp-foot, 18px) var(--fp3d-rp-foot, 18px);
        box-shadow: var(--fp3d-shadow);
        overflow: hidden;
      }
      /* time travel: the controls are in a disabled fieldset, greyed out, with a tooltip (#210) */
      .fp3d-rp-controls {
        display: contents;
        border: 0;
        margin: 0;
        padding: 0;
        min-width: 0;
      }
      .fp3d-rp-ro .fp3d-rp-controls :is(button, input):disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .fp3d-rp {
        /* two steps of surface over the sheet, in the look's own colours */
        --fp3d-tile: color-mix(in srgb, var(--fp3d-text) 7%, var(--fp3d-chrome-solid));
        --fp3d-tile-2: color-mix(in srgb, var(--fp3d-text) 15%, var(--fp3d-chrome-solid));
        font-size: 1rem;
      }
      .fp3d-rp-head {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 16px 16px 12px;
      }
      .fp3d-rp-head > div {
        flex: 1;
        min-width: 0;
      }
      h2:focus:not(:focus-visible) {
        outline: none;
      }
      h2 {
        margin: 0;
        font: 700 1.65rem/1.15 var(--fp3d-title-font);
        letter-spacing: -0.015em;
        overflow-wrap: anywhere;
      }
      .fp3d-rp-facts {
        margin: 3px 0 0;
        color: var(--fp3d-muted);
        font-size: 0.95rem;
        line-height: 1.3;
        font-variant-numeric: tabular-nums;
      }
      .fp3d-rp-ro-note {
        color: var(--fp3d-warning);
      }
      .fp3d-rp-facts .fp3d-rp-hot {
        color: var(--fp3d-danger);
        font-weight: 650;
      }
      .fp3d-rp button {
        font: inherit;
        color: inherit;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
      }
      .fp3d-rp-close {
        flex: none;
        display: grid;
        place-items: center;
        width: 48px;
        height: 48px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: var(--fp3d-tile-2);
      }
      .fp3d-rp-body {
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        padding: 2px 16px 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .fp3d-rp-body > *,
      .fp3d-rp-controls > * {
        flex: none;
        min-width: 0;
      }
      .fp3d-rp-note {
        color: var(--fp3d-muted);
        font-size: 0.9rem;
        margin: 8px 0 0;
      }
      /* the button that acts: its place never changes, only its word */
      .fp3d-rp .fp3d-rp-act {
        box-sizing: border-box;
        min-width: 64px;
        min-height: 48px;
        padding: 4px 14px;
        border: 0;
        border-radius: 15px;
        background: var(--fp3d-tile-2);
        font-size: 0.95rem;
        font-weight: 650;
        font-variant-numeric: tabular-nums;
      }
      .fp3d-rp .fp3d-rp-act[aria-pressed="true"] {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
      }
      .fp3d-rp .fp3d-rp-act[aria-busy] {
        color: var(--fp3d-muted);
        cursor: default;
      }
      .fp3d-rp .fp3d-rp-undo {
        position: relative;
        overflow: hidden;
        color: var(--fp3d-accent);
      }
      /* how long "Undo" stays */
      .fp3d-rp-undo::after {
        content: "";
        position: absolute;
        inset: auto 0 0;
        height: 3px;
        background: currentColor;
        transform-origin: left;
        animation: fp3d-rp-wait 6s linear forwards;
      }
      @keyframes fp3d-rp-wait {
        to {
          transform: scaleX(0);
        }
      }
      .fp3d-rp-lights {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 8px;
        min-height: 64px;
      }
      .fp3d-rp .fp3d-rp-main {
        min-width: 84px;
        border-radius: 20px;
        font-size: 1.05rem;
      }
      .fp3d-rp-plate {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 0 18px;
        border-radius: 20px;
        background: var(--fp3d-tile);
        font-size: 1.05rem;
        font-weight: 650;
      }
      .fp3d-rp-scenes {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      /* at least as wide as its longest word, so that no word is broken */
      .fp3d-rp-scenes:not(.fp3d-rp-all) .fp3d-rp-scene {
        flex: 1 1 0;
        min-width: min-content;
        grid-template-columns: minmax(min-content, 1fr);
      }
      .fp3d-rp-scenes:not(.fp3d-rp-all) .fp3d-rp-dots {
        flex: 0 0 48px;
        min-width: 48px;
      }
      .fp3d-rp-scenes.fp3d-rp-all {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 9em), 1fr));
      }
      .fp3d-rp .fp3d-rp-scene {
        display: grid;
        place-items: center;
        min-width: 0;
        min-height: 48px;
        padding: 4px 8px;
        border: 0;
        border-radius: 15px;
        background: var(--fp3d-tile-2);
        font-size: 0.95rem;
        font-weight: 600;
        line-height: 1.15;
        transition: background-color 0.3s ease;
      }
      .fp3d-rp .fp3d-rp-dots {
        padding: 0;
        background: var(--fp3d-tile);
      }
      .fp3d-rp-scene span {
        max-width: 100%;
        overflow: hidden;
        overflow-wrap: break-word;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }
      .fp3d-rp .fp3d-rp-fired {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        transition: none;
      }
      .fp3d-rp-tiles {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 9.2em), 1fr));
        grid-auto-flow: dense;
        gap: 8px;
      }
      .fp3d-rp-wide {
        grid-column: 1 / -1;
      }
      .fp3d-rp .fp3d-rp-tile {
        position: relative;
        display: grid;
        min-width: 0;
        border-radius: 20px;
        background: var(--fp3d-tile);
      }
      .fp3d-rp-face {
        box-sizing: border-box;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: 48px auto auto;
        align-content: start;
        justify-items: start;
        width: 100%;
        min-width: 0;
        min-height: 104px;
        margin: 0;
        padding: 8px 12px 12px 14px;
        border: 0;
        border-radius: inherit;
        background: none;
        text-align: start;
      }
      .fp3d-rp-face .fp3d-rp-icon {
        align-self: center;
      }
      :is(.fp3d-rp-face, .fp3d-rp-lamp) :is(b, .fp3d-rp-state) {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .fp3d-rp-tile b {
        font-weight: 650;
      }
      .fp3d-rp-alarm {
        outline: 2px solid var(--fp3d-danger);
        outline-offset: -2px;
      }
      .fp3d-rp-acts {
        position: absolute;
        inset-block-start: 8px;
        inset-inline-end: 8px;
        display: flex;
        gap: 8px;
      }
      /* a lamp on a wide screen: the tile is the switch */
      .fp3d-rp .fp3d-rp-lamp {
        grid-template-columns: minmax(0, 1fr);
        align-content: center;
        justify-items: start;
        min-height: 72px;
        padding: 10px 16px;
        border: 0;
        text-align: start;
        transition: background-color 0.2s ease;
      }
      /* the bar fills the tile: "start" from above would leave it no width */
      .fp3d-rp h3d-dim-bar.fp3d-rp-lamp {
        display: block;
        align-content: normal;
        justify-items: normal;
        padding: 0;
      }
      .fp3d-rp .fp3d-rp-lamp[aria-checked="true"] {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
      }
      .fp3d-rp-lamp[aria-checked="true"] .fp3d-rp-state {
        color: inherit;
      }
      .fp3d-rp-icon {
        flex: none;
        display: grid;
        place-items: center;
        width: 36px;
        height: 36px;
        margin-inline-start: -4px;
        border-radius: 50%;
      }
      .fp3d-rp-on {
        color: var(--fp3d-chrome-solid);
        background: var(--fp3d-warm);
      }
      .fp3d-rp-name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .fp3d-rp-state {
        font-size: 0.9rem;
        color: var(--fp3d-muted);
        font-variant-numeric: tabular-nums;
      }
      .fp3d-rp-state.fp3d-rp-hot {
        color: var(--fp3d-danger);
      }
      .fp3d-rp-heat {
        display: grid;
        gap: 8px;
        padding: 0 12px 12px;
      }
      .fp3d-rp-stepper {
        display: grid;
        grid-template-columns: 64px 1fr 64px;
        align-items: center;
        text-align: center;
        font: 700 2.1rem/1.1 var(--fp3d-title-font);
        font-variant-numeric: tabular-nums;
      }
      .fp3d-rp-stepper small {
        margin-inline-start: 4px;
        font: 600 1rem var(--fp3d-font);
        color: var(--fp3d-muted);
      }
      .fp3d-rp .fp3d-rp-stepper .fp3d-rp-act {
        min-height: 56px;
        padding: 0;
        font: 600 1.6rem/1 var(--fp3d-font);
      }
      .fp3d-rp-warm {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(0, 1fr);
        gap: 6px;
      }
      .fp3d-rp .fp3d-rp-warm .fp3d-rp-act {
        min-width: 0;
        min-height: 52px;
        padding: 0;
        font-size: 1.05rem;
      }
      .fp3d-rp-chips,
      .fp3d-rp-buttons,
      .fp3d-rp-sheets {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .fp3d-rp .fp3d-rp-chips .fp3d-chip {
        box-shadow: none;
        min-height: 44px;
        padding: 4px 16px;
        background: none;
        border: 1px solid var(--fp3d-line);
        font-size: 0.9rem;
      }
      .fp3d-rp .fp3d-rp-chips .fp3d-chip[aria-pressed="true"] {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        border-color: transparent;
      }
      .fp3d-rp .fp3d-rp-sheet {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 44px;
        padding: 0 16px;
        border-radius: 15px;
        border: 0;
        background: var(--fp3d-tile);
        font-size: 0.95rem;
        font-weight: 550;
      }
      /* the lines that open */
      .fp3d-rp-folds {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        margin-top: 2px;
      }
      .fp3d-rp-fold + .fp3d-rp-fold {
        border-top: 1px solid color-mix(in srgb, var(--fp3d-text) 16%, transparent);
      }
      summary {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 50px;
        padding: 0 2px;
        border-radius: 12px;
        list-style: none;
        cursor: pointer;
        font-weight: 600;
        -webkit-tap-highlight-color: transparent;
      }
      summary::-webkit-details-marker {
        display: none;
      }
      summary span {
        flex: 1;
        min-width: 0;
      }
      .fp3d-rp-fold-rest:not([open]) > summary {
        color: var(--fp3d-muted);
        font-weight: 500;
      }
      .fp3d-rp-every {
        margin-top: 6px;
      }
      .fp3d-rp-every summary {
        min-height: 56px;
        padding: 0 18px;
        border: 1px solid color-mix(in srgb, var(--fp3d-text) 30%, transparent);
        border-radius: 20px;
      }
      summary small {
        flex: none;
        font-size: 0.9rem;
        font-weight: 500;
        color: var(--fp3d-muted);
        font-variant-numeric: tabular-nums;
      }
      summary i {
        flex: none;
        display: grid;
        color: var(--fp3d-muted);
        transition: transform 0.18s ease-out;
      }
      :host(:dir(rtl)) summary i {
        transform: scaleX(-1);
      }
      details[open] > summary i,
      :host(:dir(rtl)) details[open] > summary i {
        transform: rotate(90deg);
      }
      h3 {
        margin: 14px 0 4px;
        font-size: 0.9rem;
        font-weight: 600;
        color: var(--fp3d-muted);
      }
      .fp3d-rp-opened {
        margin: 2px -10px 6px;
        padding: 0 10px 12px;
        border-radius: 16px;
        background: var(--fp3d-tile);
      }
      .fp3d-rp-inner .fp3d-rp-opened {
        margin-inline: 0;
        padding-inline: 0;
      }
      .fp3d-rp-row {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .fp3d-rp-line {
        flex: 1;
        min-width: 0;
        min-height: 52px;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0;
        border: 0;
        border-radius: 12px;
        background: none;
        text-align: start;
      }
      .fp3d-rp-line .fp3d-rp-icon {
        margin-inline-start: 0;
        color: var(--fp3d-muted);
      }
      .fp3d-rp-line .fp3d-rp-on {
        color: var(--fp3d-chrome-solid);
      }
      .fp3d-rp-line .fp3d-rp-name {
        flex: 1;
        font-weight: 550;
      }
      .fp3d-rp-line .fp3d-rp-state {
        flex: none;
        max-width: 45%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .fp3d-rp-away .fp3d-rp-name {
        color: var(--fp3d-muted);
        font-weight: 500;
      }
      .fp3d-switch {
        flex: none;
        position: relative;
        width: 56px;
        height: 44px;
        padding: 0;
        border: 0;
        background: none;
      }
      .fp3d-switch::before {
        content: "";
        position: absolute;
        inset: 6px 0;
        border-radius: 999px;
        background: var(--fp3d-switch-off);
        transition: background-color 0.2s ease;
      }
      .fp3d-switch::after {
        content: "";
        position: absolute;
        top: 10px;
        inset-inline-start: 4px;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: #e6eefc;
        transition: inset-inline-start 0.2s ease;
      }
      .fp3d-switch[aria-checked="true"]::before {
        background: var(--fp3d-primary);
      }
      .fp3d-switch[aria-checked="true"]::after {
        inset-inline-start: 28px;
        background: var(--fp3d-primary-text);
      }
      .fp3d-switch:disabled {
        opacity: 0.4;
        cursor: default;
      }
      .fp3d-rp-body-of {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 12px;
      }
      .fp3d-rp-warmth {
        width: 100%;
        height: 44px;
        margin: 0;
        appearance: none;
        -webkit-appearance: none;
        background: linear-gradient(90deg, #ff9a3c, #ffe9cf 55%, #cfe3ff) center / 100% 26px no-repeat;
        border-radius: 22px;
        cursor: ew-resize;
        touch-action: pan-y;
      }
      .fp3d-rp-warmth::-webkit-slider-thumb {
        -webkit-appearance: none;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 3px solid #fff;
        background: transparent;
        box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.55), inset 0 0 0 1px rgba(0, 0, 0, 0.4);
      }
      .fp3d-rp-warmth::-moz-range-thumb {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        border: 3px solid #fff;
        background: transparent;
        box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.55);
      }
      .fp3d-rp-swatches {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 6px;
      }
      .fp3d-rp .fp3d-rp-swatch {
        width: 44px;
        height: 44px;
        padding: 0;
        border-radius: 50%;
        border: 2px solid color-mix(in srgb, var(--fp3d-text) 30%, transparent);
        background: var(--c);
      }
      .fp3d-rp-tile > .fp3d-rp-inner {
        padding: 0 12px 6px;
      }
      .fp3d-rp-slider {
        display: grid;
        grid-template-columns: minmax(70px, auto) minmax(0, 1fr);
        align-items: center;
        gap: 12px;
        min-height: 44px;
        font-size: 0.9rem;
        color: var(--fp3d-muted);
      }
      .fp3d-rp-slider input {
        width: 100%;
        min-height: 44px;
        margin: 0;
        accent-color: var(--fp3d-primary);
      }
      .fp3d-rp .fp3d-rp-small {
        flex: 1;
        min-height: 48px;
        border: 0;
        border-radius: 15px;
        background: var(--fp3d-tile-2);
        font-size: 0.95rem;
      }
      .fp3d-rp-camera-wrap {
        margin: 4px 0 8px;
      }
      .fp3d-rp-camera {
        display: grid;
        place-items: center;
        width: 100%;
        aspect-ratio: 16 / 9;
        border-radius: 16px;
        background: #05080f;
      }
      .fp3d-rp-camera[data-tall] {
        aspect-ratio: 1;
      }
      .fp3d-rp-camera .fp3d-rp-note {
        margin: 0;
        color: #dbe4f5;
      }
      figcaption {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 10px;
        min-height: 48px;
        padding-top: 6px;
        font-weight: 550;
      }
      figcaption .fp3d-rp-name {
        flex: 1;
      }
      .fp3d-rp .fp3d-rp-look {
        min-height: 44px;
        font-size: 0.9rem;
      }
      .fp3d-rp .fp3d-rp-quiet {
        align-self: start;
        min-height: 44px;
        padding: 0 2px;
        border: 0;
        background: none;
        color: var(--fp3d-muted);
        font-size: 0.9rem;
        font-weight: 550;
        text-decoration: underline;
        text-decoration-color: color-mix(in srgb, currentColor 40%, transparent);
        text-underline-offset: 4px;
      }
      .fp3d-rp :is(button, input, summary):focus-visible,
      h2:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
      .fp3d-rp .fp3d-rp-face:focus-visible {
        outline-offset: -2px;
      }
      @media (hover: hover) {
        .fp3d-rp :is(.fp3d-rp-act, .fp3d-rp-scene, .fp3d-rp-close, .fp3d-rp-sheet, .fp3d-rp-small):not(:disabled, [aria-pressed="true"], .fp3d-rp-fired):hover {
          background: color-mix(in srgb, var(--fp3d-text) 24%, var(--fp3d-chrome-solid));
        }
        .fp3d-rp button.fp3d-rp-face:hover {
          background: color-mix(in srgb, var(--fp3d-text) 5%, transparent);
        }
        .fp3d-rp .fp3d-rp-lamp[aria-checked="false"]:hover {
          background: var(--fp3d-tile-2);
        }
      }
      /* a wall tablet: a hand that comes from two metres away */
      @media (pointer: coarse) and (min-width: 1001px) {
        .fp3d-rp-close {
          width: 64px;
          height: 64px;
        }
        .fp3d-rp-lights {
          min-height: 76px;
        }
        .fp3d-rp .fp3d-rp-scene {
          min-height: 60px;
        }
        .fp3d-rp .fp3d-rp-lamp {
          min-height: 80px;
        }
      }
      @media (forced-colors: active) {
        .fp3d-rp-tile,
        .fp3d-rp-plate,
        .fp3d-rp .fp3d-rp-act {
          border: 1px solid;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .fp3d-rp-undo::after {
          animation: none;
          content: none;
        }
        .fp3d-switch::before,
        .fp3d-switch::after,
        summary i,
        .fp3d-rp .fp3d-rp-lamp,
        .fp3d-rp .fp3d-rp-scene {
          transition: none;
        }
      }
      /* a phone's sheet: a low header, so the room has the space (#776) */
      @media ${unsafeCSS(PHONE_MEDIA)} {
        .fp3d-rp-grab {
          height: 18px;
        }
        .fp3d-rp-head {
          padding: 2px 16px 12px;
        }
      }
    `,
  ];
}

/** What can be set on a lamp. */
function lampParts(st: HassEntity): { dim: boolean; temp: boolean; color: boolean } {
  const modes = (st.attributes.supported_color_modes as string[] | undefined) ?? [];
  return { dim: dimmable(st), temp: modes.includes("color_temp"), color: modes.some((m) => ["hs", "rgb", "rgbw", "rgbww", "xy"].includes(m)) };
}

defineElement("h3d-room-panel", Fp3dRoomPanel);
