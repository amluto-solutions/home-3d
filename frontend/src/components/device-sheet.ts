// One sheet for every device (#809): its name, one large control, one main button that always stands at the same place,
// "Last hours" and "All settings" (Home Assistant's own dialog). On a phone it comes up over the tab bar, on a wide window
// it stands at the side (sheet-frame.ts). A TV has the same frame with its remote in it (tv-view.ts). A chunk of its own,
// loaded with the first device tapped.
//
// "Turn off" switches at once and turns into "Undo" for six seconds (undo-bar.ts); a device marked to ask first asks,
// with what it is about to do as the question.

import { pictureGone, pictureHere } from "../broken-picture.ts";
import { whole } from "../whole-picture.ts";
import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from "lit";
import { askConfirm } from "../ask.ts";
import { readingIcon } from "../reading-icons.ts";
import { defineElement } from "../define.ts";
import { durationText, stillUrl, vacuumAreasOf, vacuumBusy, vacuumControls, vacuumRun } from "../device-popup-model.ts";
import { heatOf, heatStep, loadHours, planOf, printerButtons, sheetKind, shownSwatch, swatches, symbolOf, type Heat, type Hours, type SheetKind } from "../device-sheet-model.ts";
import { brightnessOf, type CarState, carState, coverControls, domainOf, isActive, isUnavailable, powerSensorOf, slatsInverted, slatsOnly, slatTilt, tempUnit } from "../devices.ts";
import { modalFocus } from "../dialog-focus.ts";
import { readPower } from "../energy.ts";
import { callServiceSafe } from "../failure.ts";
import { formatPower } from "../format-power.ts";
import { formatNumber, translate, type I18nKey } from "../i18n.ts";
import { iconPath } from "../icons.ts";
import { coverPositionable, lightAbilities } from "../light-abilities.ts";
import { liveCamera, type LiveCamera } from "../live-camera.ts";
import { openMoreInfo, stateText } from "../markers.ts";
import { commanded, playService, target } from "../media-play.ts";
import { fanSpeed, fanSpeeds, speedPercent } from "../fan-speed.ts";
import { cleanName } from "../names.ts";
import type { Building } from "../model.ts";
import type { PrinterDetails } from "../printer-live.ts";
import type { PrinterCardInfo } from "../printer.ts";
import { frameHead, type GrowFrom, SheetFrame } from "../sheet-frame.ts";
import { formatDateTime, formatTime, timeStyleOf } from "../time-text.ts";
import type { HassEntity, HomeAssistant } from "../types.ts";
import { switchUndo, undoNow, UNDO_EVENT, type UndoDetail } from "../undo-bar.ts";
import "./ask-dialog.ts";
import "./big-bar.ts";
import "./device-hours.ts";
import { sheetStyles } from "./device-sheet-css.ts";

/** What the 3D view knows of the device (view3d.ts sheetArgs). */
export interface SheetArgs {
  entity: string;
  building: Building;
  /** Where it stands, and which entity each item stands for. */
  at: { floorId: string; roomId: string | null } | null;
  items?: ReadonlyMap<string, string>;
  /** Ask before switching. */
  ask?: boolean;
  /** No look through the camera (the flat plan). */
  noLook?: boolean;
  /** Only looking (#553): a camera's picture, no button that switches. */
  viewOnly?: boolean;
  /** A switch or button that starts a garage door: one press, no on and off (#677). */
  pulse?: boolean;
  /** The parking spot whose car this is. */
  car?: string;
  /** A car charger: what it does now, in words ("Charging · 6.4 kW"), and the sensors those words come from. */
  charger?: { text: string; on: boolean; from: readonly (string | null | undefined)[] };
  printer?: { info: PrinterCardInfo; details: (hass: HomeAssistant) => PrinterDetails };
  /** The left and the right speaker that it is one of (#830): the controls are for both. */
  pair?: { ids: readonly string[]; name: string | null };
  /** A window with a motor and a blind (public #7): the one not shown, to change to. */
  parts?: readonly { id: string; name: string }[];
  /** The cover opens a window: no cloth is drawn for it. */
  motor?: boolean;
}

/** Clicks this soon after it opened belong to the tap that opened it (Android sends them late, #1208). */
const FRESH_MS = 400;
const STILL_MS = 3000;
const HEAT_WAIT_MS = 700;
/** How long a chosen temperature stays on show until the heating says it itself (a heat pump takes some seconds). */
const HEAT_ANSWER_MS = 15_000;
const DIM_EVERY_MS = 300;

const svg = (d: string, size = 28) =>
  html`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${d} /></svg>`;
const MINUS = "M5 12h14";
const PLUS = "M12 5v14M5 12h14";
const PLAY = "M8 5v14l11-7z";
const PAUSE = "M8.5 5.5v13M15.5 5.5v13";
const PREV = "M18 6v12l-9-6zM6 6v12";
const NEXT = "M6 6v12l9-6zM18 6v12";
const CHECK = "m5 12.5 4.5 4.5L19 7.5";
const PRINTER = "M5 21h14M6 21V4h12v17M9 4v5l3 3 3-3V4M9 17h6";
const CAR = "M4 16v-4l2-5h12l2 5v4zM4 12h16M7 19v-3M17 19v-3";

export class Fp3dDeviceSheet extends LitElement {
  static properties = {
    hass: { attribute: false },
    args: { attribute: false },
    over: { attribute: false },
    from: { attribute: false },
    _hours: { state: true },
    _past: { state: true },
    _undo: { state: true },
    _draft: { state: true },
    _sent: { state: true },
    _rooms: { state: true },
    _picked: { state: true },
    _tick: { state: true },
    _live: { state: true },
  };

  declare hass: HomeAssistant;
  declare args: SheetArgs;
  /** What stands over the picture: the sheet stands on the bar and over the room's panel (view3d.ts overView). */
  declare over: (() => Iterable<Element | null | undefined>) | null;
  /** The card it grows out of (sheet-frame.ts). */
  declare from: GrowFrom | null;
  /** The last 24 hours; undefined while they load, null when there are none. */
  private declare _hours: Hours | null | undefined;
  /** "Last hours" is open. */
  private declare _past: boolean;
  /** The number of the switch that the main button can take back. */
  private declare _undo: number | null;
  /** The temperature chosen and not yet sent. */
  private declare _draft: number | null;
  /** The temperature on its way to the device, and those it may still tell until it has it. */
  private declare _sent: { value: number; old: number[] } | null;
  private sentTimer: ReturnType<typeof setTimeout> | undefined;
  /** The rooms a robot can be sent to, [area id, name], and those chosen. */
  private declare _rooms: [string, string][];
  private declare _picked: ReadonlySet<string>;
  private declare _tick: number;
  private declare _live: LiveCamera | null;
  private opened = 0;
  private dimmed = 0;
  private heatTimer: ReturnType<typeof setTimeout> | undefined;
  private ticker: ReturnType<typeof setInterval> | undefined;
  private hoursFor = "";
  private roomsFor = "";
  private liveOf: string | null = null;

  constructor() {
    super();
    this.over = this.from = null;
    this.fresh();
    new SheetFrame(this, () => this.close());
    this.addEventListener("click", (e) => performance.now() - this.opened < FRESH_MS && e.detail > 0 && e.stopImmediatePropagation(), true);
  }

  private fresh(): void {
    clearTimeout(this.heatTimer);
    clearTimeout(this.sentTimer);
    this._sent = null;
    this._hours = undefined;
    this._past = false;
    this._undo = null;
    this._draft = null;
    this._rooms = [];
    this._picked = new Set();
    this._tick = 0;
    this._live = null;
    this.liveOf = null;
    this.hoursFor = this.roomsFor = "";
    this.opened = performance.now();
  }

  connectedCallback(): void {
    super.connectedCallback();
    // a drag on the sheet is its own, not the house's (viewer/controls.ts)
    this.setAttribute("data-own-pointer", "");
    addEventListener(UNDO_EVENT, this.onUndo);
    this.ticker = setInterval(() => !document.hidden && this.cameraOf() && this._tick++, STILL_MS);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    removeEventListener(UNDO_EVENT, this.onUndo);
    clearInterval(this.ticker);
    // a temperature chosen a moment ago goes out all the same
    if (this._draft !== null) this.sendHeat();
    clearTimeout(this.sentTimer);
    this._sent = null;
    this._live = null;
    this.liveOf = null;
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    const was = changed.get("args") as SheetArgs | undefined;
    if (!was || was.entity === this.args?.entity) return;
    if (this._draft !== null) this.sendHeat(was.entity);
    this.fresh();
  }

  protected updated(): void {
    const id = this.args?.entity;
    if (!id || !this.hass) return;
    const kind = this.kind;
    if (this._live) this._live.hass = this.hass;
    if ((kind === "sensor" || this._past) && this.hoursFor !== id) void this.loadPast(id);
    if (kind === "vacuum" && this.roomsFor !== id) {
      this.roomsFor = id;
      void vacuumAreasOf(this.hass, id).then((r) => this.args.entity === id && (this._rooms = r));
    }
    const camera = this.cameraOf();
    if (camera === this.liveOf) return;
    this.liveOf = camera;
    this._live = null;
    if (camera)
      liveCamera(this.hass, camera).then(
        (el) => this.liveOf === camera && this.isConnected && (this._live = el),
        () => undefined,
      );
  }

  private async loadPast(id: string): Promise<void> {
    this.hoursFor = id;
    const hours = await loadHours(this.hass, id).catch(() => null);
    if (this.args.entity === id) this._hours = hours;
  }

  private get kind(): SheetKind {
    return sheetKind(this.args.entity, this.args);
  }

  /** The camera whose picture the sheet shows. */
  private cameraOf(): string | null {
    if (!this.args) return null;
    return this.kind === "camera" ? this.args.entity : (this.args.printer?.info.camera ?? null);
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  /** What the plan says about it, read once per drawing. */
  private plan: ReturnType<typeof planOf> = { own: null, room: null, item: null };

  private get name(): string {
    const { own, room } = this.plan;
    if (this.args.pair?.name) return this.args.pair.name;
    return cleanName(this.hass, this.args.entity, { plan: this.args.building, room, own });
  }

  private close(): void {
    this.dispatchEvent(new CustomEvent("close", { bubbles: true, composed: true }));
  }

  private settings(): void {
    // a printer's own card has its filament and temperatures
    if (this.args.printer) return void this.dispatchEvent(new CustomEvent("open-card"));
    openMoreInfo(this, this.args.entity);
  }

  // --- switching ---

  private readonly onUndo = (e: Event): void => {
    const d = (e as CustomEvent<UndoDetail>).detail;
    if (d.open) this._undo = d.ids.includes(this.args?.entity) ? d.id : null;
    else if (d.id === this._undo) this._undo = null;
  };

  private call(service: string, data: Record<string, unknown> = {}, id = this.args.entity, domain = domainOf(id)): void {
    callServiceSafe(this.hass, domain, service, { entity_id: id, ...data }, (error) => {
      this._sent = null;
      return this.t("service_failed", { error });
    });
  }

  private question(text: string, ok: string): Promise<boolean> {
    return askConfirm(text, { ok, cancel: this.t("cancel") });
  }

  /** Runs `act`; a device marked so asks first ("Turn off: Network rack?"), with the same word on the button. */
  private async guard(verb: string, act: () => unknown): Promise<void> {
    if (!this.args.ask || (await this.question(this.t("ds_ask", { verb, name: this.name }), verb))) act();
  }

  /** On or off, with the way back in the same button. */
  private power(on: boolean): void {
    void this.guard(this.t(on ? "tv_on" : "tv_off"), () => switchUndo(this.hass, [...this.players], on ? "on" : "off", { quiet: true }));
  }

  /** Whom the sound controls are for. */
  private get players(): readonly string[] {
    return this.args.pair?.ids ?? [this.args.entity];
  }

  /** A command to the speaker, or to both of a pair (their group passes it on by itself). */
  private playerCall(service: string, data: Record<string, unknown> = {}, all = false): void {
    const ids = all ? this.players : commanded(this.hass, this.players);
    callServiceSafe(this.hass, "media_player", service, { entity_id: target(ids), ...data }, (error) => this.t("service_failed", { error }));
  }

  // --- the parts ---

  private main(text: unknown, act: () => void, strong = false) {
    if (this._undo !== null) return html`<button class="main" @click=${() => undoNow()}>${this.t("undo")}</button>`;
    return html`<button class="main ${strong ? "strong" : ""}" @click=${act}>${text}</button>`;
  }

  private powerButton(on: boolean) {
    return this.main(this.t(on ? "tv_off" : "tv_on"), () => this.power(!on), !on);
  }

  private bar(o: { value: number; label: string; text?: (v: number) => string; min?: number; max?: number; step?: number; thin?: boolean; fixed?: boolean; shade?: boolean; slide?: (v: number) => void; set?: (v: number) => void }) {
    const at = (e: Event) => (e as CustomEvent<{ value: number }>).detail.value;
    return html`<h3d-big-bar
      .value=${o.value}
      .min=${o.min ?? 0}
      .max=${o.max ?? 100}
      .step=${o.step ?? 1}
      .label=${o.label}
      .text=${o.text ?? ((v: number) => `${Math.round(v)} %`)}
      ?thin=${!!o.thin}
      ?fixed=${!!o.fixed}
      ?shade=${!!o.shade}
      @slide=${(e: Event) => o.slide?.(at(e))}
      @set=${(e: Event) => o.set?.(at(e))}
    ></h3d-big-bar>`;
  }

  private chip(text: unknown, on: boolean, act: () => void) {
    return html`<button class="chip" aria-pressed=${on} @click=${act}>${text}</button>`;
  }

  /** A device that only says something: its state as large as a control. */
  private tile(big: unknown, small: unknown, on: boolean) {
    return html`<div class="tile ${on ? "on" : ""}"><b>${big}</b>${small ? html`<span>${small}</span>` : nothing}</div>`;
  }

  // --- lamps ---

  private light(st: HassEntity) {
    const on = st.state === "on";
    const can = lightAbilities(st);
    const pct = on ? Math.max(1, Math.round((brightnessOf(st.attributes) ?? 255) / 2.55)) : 0;
    const list = swatches(st);
    const shown = shownSwatch(st, list);
    const send = (v: number) => (v < 1 ? this.call("turn_off") : this.call("turn_on", { brightness_pct: v }));
    return html`${can.dim
        ? this.bar({
            value: pct,
            label: this.t("brightness"),
            text: (v) => (v < 1 ? this.t("state_off") : `${Math.round(v)} %`),
            // the lamp follows the finger, a few times a second
            slide: (v) => {
              if (this.args.ask || v < 1 || performance.now() - this.dimmed < DIM_EVERY_MS) return;
              this.dimmed = performance.now();
              send(v);
            },
            set: (v) => void this.guard(this.t(v < 1 ? "tv_off" : "tv_on"), () => send(v)),
          })
        : this.tile(this.t(on ? "state_on" : "state_off"), null, on)}
      ${list.length
        ? html`<div class="colours" role="group" aria-label=${this.t("color")}>
            ${list.map((s) => html`<button class="colour" style="--c:${s.css}" aria-label=${this.t(`ds_c_${s.key}`)} title=${this.t(`ds_c_${s.key}`)} aria-pressed=${s === shown} @click=${() => this.call("turn_on", s.data)}></button>`)}
            ${can.color ? html`<button class="colour wheel" aria-label=${this.t("ds_c_more")} title=${this.t("ds_c_more")} @click=${() => this.settings()}></button>` : nothing}
          </div>`
        : nothing}`;
  }

  // --- heating ---

  private degrees(v: number, step = 0.5): string {
    return `${formatNumber(this.hass, v, step >= 1 ? 0 : 1)}°`;
  }

  private sendHeat(id = this.args.entity): void {
    clearTimeout(this.heatTimer);
    const temperature = this._draft;
    this._draft = null;
    if (temperature === null) return;
    const told = this.hass.states[id]?.attributes.temperature;
    if (id === this.args.entity && typeof told === "number") {
      clearTimeout(this.sentTimer);
      this._sent = { value: temperature, old: [...(this._sent ? [...this._sent.old, this._sent.value] : []), told] };
      this.sentTimer = setTimeout(() => (this._sent = null), HEAT_ANSWER_MS);
    }
    this.call("set_temperature", { temperature }, id);
  }

  /** The temperature it is set to: the one just chosen, until the device says it or something new. */
  private aim(h: Heat): number | null {
    if (this._draft !== null) return this._draft;
    const s = this._sent;
    return s && h.on && h.target !== null && s.old.includes(h.target) ? s.value : h.target;
  }

  private chooseHeat(value: number, wait: boolean): void {
    this._draft = value;
    clearTimeout(this.heatTimer);
    if (wait) this.heatTimer = setTimeout(() => this.sendHeat(), HEAT_WAIT_MS);
    else this.sendHeat();
  }

  private programme(st: HassEntity, p: string): string {
    const own = (this.hass as { formatEntityAttributeValue?: (s: HassEntity, a: string, v: string) => string }).formatEntityAttributeValue?.(st, "preset_mode", p);
    return own || p.charAt(0).toUpperCase() + p.slice(1).replace(/_/g, " ");
  }

  private climate(st: HassEntity, h: Heat) {
    const target = this.aim(h);
    const round = (by: 1 | -1) =>
      html`<button class="round" aria-label=${this.t(by < 0 ? "temp_down" : "temp_up")} ?disabled=${!h.on || (by < 0 ? target! <= h.min : target! >= h.max)} @click=${() => this.chooseHeat(heatStep(target!, by, h), true)}>${svg(by < 0 ? MINUS : PLUS, 32)}</button>`;
    const span = h.low !== null && h.high !== null ? `${this.degrees(h.low, h.step)} – ${this.degrees(h.high, h.step)}` : null;
    const big = !h.on ? this.t("state_off") : target !== null ? this.degrees(target, h.step) : (span ?? (h.now !== null ? this.degrees(h.now) : stateText(this.hass, st)));
    const chips = !h.on
      ? []
      : h.presets.length
        ? h.presets.map((p) => this.chip(this.programme(st, p), p === h.preset, () => this.call("set_preset_mode", { preset_mode: p })))
        : h.fixed.map((f) => this.chip(`${this.degrees(f.value, 1)} ${this.t(`ds_${f.key}`)}`, target === f.value, () => this.chooseHeat(f.value, false)));
    return html`<div class="heat">${target !== null ? round(-1) : nothing}<output class=${h.on && target !== null ? "" : "word"} aria-live="polite">${big}</output>${target !== null ? round(1) : nothing}</div>
      ${chips.length ? html`<div class="chips">${chips}</div>` : nothing}`;
  }

  private climateMain(st: HassEntity, h: Heat) {
    if (!h.mode) return nothing;
    const water = domainOf(st.entity_id) === "water_heater";
    const verb = this.t(h.cools || water ? (h.on ? "tv_off" : "tv_on") : h.on ? "ds_heat_off" : "ds_heat_on");
    const how = water ? (h.on ? "off" : "on") : { domain: "climate", service: "set_hvac_mode", data: { hvac_mode: h.on ? "off" : h.mode } };
    return this.main(verb, () => void this.guard(verb, () => switchUndo(this.hass, [st.entity_id], how, { quiet: true, text: verb })), !h.on);
  }

  // --- blinds ---

  private opensWindow(st: HassEntity): boolean {
    return st.entity_id.startsWith("cover.") && (!!this.args.motor || st.attributes.device_class === "window");
  }

  private cover(st: HassEntity) {
    const c = coverControls(st);
    const pos = typeof st.attributes.current_position === "number" && coverPositionable(st) ? Math.round(st.attributes.current_position as number) : null;
    const tilt = c.tiltPosition ? slatTilt(st, !!slatsInverted(this.args.building, st.entity_id)) : null;
    const move = (verb: I18nKey, service: string, data?: Record<string, unknown>) => void this.guard(this.t(verb), () => this.call(service, data));
    const pane = this.opensWindow(st);
    const main =
      pos !== null
        ? html`<div class=${pane ? "" : "shade"}>${this.bar({
            shade: !pane,
            value: pos,
            step: 5,
            label: this.t("position"),
            text: (v) => (v >= 100 ? this.t("state_open") : v <= 0 ? this.t("state_closed") : this.t("ds_open_n", { n: Math.round(v) })),
            set: (v) => move(v >= pos ? "cover_open" : "cover_close", "set_cover_position", { position: v }),
          })}</div>`
        : tilt === null
          ? this.tile(stateText(this.hass, st), null, st.state !== "closed")
          : nothing;
    const slats =
      tilt !== null
        ? this.bar({ thin: pos !== null, value: tilt, step: 5, label: this.t("cover_tilt"), text: (v) => `${this.t("cover_tilt")} ${Math.round(v)} %`, set: (v) => move("cover_tilt", "set_cover_tilt_position", { tilt_position: slatsInverted(this.args.building, st.entity_id) ? 100 - v : v }) })
        : (c.tiltOpen || c.tiltClose) && !slatsOnly(c)
          ? html`<div class="chips">
              ${c.tiltOpen ? this.chip(this.t("cover_tilt_open"), false, () => move("cover_tilt_open", "open_cover_tilt")) : nothing}
              ${c.tiltClose ? this.chip(this.t("cover_tilt_close"), false, () => move("cover_tilt_close", "close_cover_tilt")) : nothing}
            </div>`
          : nothing;
    return html`${main}${slats}`;
  }

  private coverMain(st: HassEntity) {
    const c = coverControls(st);
    // while it runs there is one thing to want
    const slats = slatsOnly(c);
    if ((st.state === "opening" || st.state === "closing") && (c.stop || (slats && c.tiltStop))) return html`<button class="main strong" @click=${() => this.call(slats ? "stop_cover_tilt" : "stop_cover")}>${this.t("cover_stop")}</button>`;
    const pos = st.attributes.current_position;
    const btn = (verb: "cover_open" | "cover_close") => {
      const open = verb === "cover_open";
      const [service, data] = (open ? c.open : c.close) ? [open ? "open_cover" : "close_cover", {}] : slats && (open ? c.tiltOpen : c.tiltClose) ? [open ? "open_cover_tilt" : "close_cover_tilt", {}] : c.position ? ["set_cover_position", { position: open ? 100 : 0 }] : [null, {}];
      if (!service) return nothing;
      // open slats stand anywhere between: only "closed" says that there is nothing left to do
      const there = slats ? !open && st.state === "closed" : typeof pos === "number" ? pos === (open ? 100 : 0) : st.state === (open ? "open" : "closed");
      return html`<button class="main" aria-disabled=${there} @click=${() => !there && void this.guard(this.t(verb), () => this.call(service, data))}>${this.t(verb)}</button>`;
    };
    const both = [btn("cover_open"), btn("cover_close")];
    return both.every((b) => b === nothing) ? nothing : html`<div class="pair">${both}</div>`;
  }

  // --- speakers ---

  private media(st: HassEntity) {
    const a = st.attributes;
    const f = Number(a.supported_features ?? 0);
    const off = st.state === "off" || st.state === "standby";
    const title = typeof a.media_title === "string" && !off ? a.media_title : "";
    const sub = [a.media_artist, a.app_name].find((x): x is string => typeof x === "string" && !!x) ?? "";
    const art = !off && typeof a.entity_picture === "string" ? (a.entity_picture as string) : null;
    const vol = typeof a.volume_level === "number" && f & 4 ? Math.round((a.volume_level as number) * 100) : null;
    const sources = f & 2048 && !off && Array.isArray(a.source_list) ? (a.source_list as string[]) : [];
    const play = [
      ...(this.args.building.settings.media_presets ?? []).map((p) => this.chip(p.label, false, () => this.playerCall("play_media", { media_content_type: p.type, media_content_id: p.content }))),
      ...sources.slice(0, 24).map((s) => this.chip(s, s === a.source, () => this.playerCall("select_source", { source: s }))),
    ];
    return html`${title || art ? html`<div class="now">${art ? html`<img class="art" src=${art} alt="" @error=${pictureGone} @load=${pictureHere} />` : nothing}<div><b>${title || stateText(this.hass, st)}</b>${title && sub ? html`<span>${sub}</span>` : nothing}</div></div>` : nothing}
      ${vol !== null ? this.bar({ value: vol, label: this.t("volume"), text: (v) => `${this.t("volume")} ${Math.round(v)} %`, set: (v) => this.playerCall("volume_set", { volume_level: v / 100 }, true) }) : title || art ? nothing : this.tile(stateText(this.hass, st), null, !off)}
      ${play.length ? html`<div class="chips roll" role="group" aria-label=${this.t(sources.length ? "tv_source" : "media_play_head")}>${play}</div>` : nothing}`;
  }

  private mediaMain(st: HassEntity) {
    const f = Number(st.attributes.supported_features ?? 0);
    if ((st.state === "off" || st.state === "standby") && f & 128) return this.powerButton(false);
    const playing = st.state === "playing";
    const side = (bit: number, label: I18nKey, d: string, service: string) => (f & bit ? html`<button class="round small" aria-label=${this.t(label)} title=${this.t(label)} @click=${() => this.playerCall(service)}>${svg(d)}</button>` : nothing);
    return html`<div class="play">
      ${side(16, "previous", PREV, "media_previous_track")}
      <button class="main ${playing ? "" : "strong"}" @click=${() => this.playerCall(playService(st, !playing))}>${svg(playing ? PAUSE : PLAY, 24)}${this.t(playing ? "dp_vac_pause" : "media_play_head")}</button>
      ${side(32, "next", NEXT, "media_next_track")}
    </div>`;
  }

  // --- robot vacuums and mowers ---

  private vacuumWord(state: string): string {
    const key = `dp_vac_${state}` as I18nKey;
    const text = this.t(key);
    return text === key ? state.replace(/_/g, " ") : text;
  }

  private vacuum(st: HassEntity) {
    const run = vacuumRun(this.hass, st);
    const last = [run.when ? formatDateTime(new Date(run.when), timeStyleOf(this.hass)) : null, run.area, run.seconds !== null ? durationText(run.seconds) : null].filter(Boolean).join(" · ");
    if (this._rooms.length && !vacuumBusy(st.state) && st.state !== "paused")
      return html`<p class="ask" id="which">${this.t("ds_which")}</p>
        <div class="rooms" role="group" aria-labelledby="which">
          ${this._rooms.map(([id, name]) => {
            const on = this._picked.has(id);
            const flip = () => {
              const next = new Set(this._picked);
              if (!next.delete(id)) next.add(id);
              this._picked = next;
            };
            return this.chip(html`${on ? svg(CHECK, 20) : nothing}${name}`, on, flip);
          })}
        </div>
        ${last ? html`<p class="soft">${this.t("dp_vac_last_run")}: ${last}</p>` : nothing}`;
    return this.tile(this.vacuumWord(st.state), last, vacuumBusy(st.state));
  }

  private vacuumMain(st: HassEntity) {
    const mower = domainOf(st.entity_id) === "lawn_mower";
    const can = mower ? { start: "start_mowing", pause: true, stop: false, home: true } : vacuumControls(st);
    const home = can.home && st.state !== "docked" && st.state !== "returning" ? html`<button class="main" @click=${() => this.call(mower ? "dock" : "return_to_base")}>${this.t("ds_dock")}</button>` : nothing;
    if (st.state === "cleaning" || st.state === "mowing") {
      const halt = can.pause ? "pause" : can.stop ? "stop" : null;
      return html`<div class="pair">${halt ? html`<button class="main strong" @click=${() => this.call(halt)}>${this.t(halt === "pause" ? "dp_vac_pause" : "dp_vac_stop")}</button>` : nothing}${home}</div>`;
    }
    const picked = this._rooms.filter(([id]) => this._picked.has(id));
    const verb = st.state === "paused" ? this.t("dp_vac_resume") : picked.length === 1 ? this.t("ds_clean", { name: picked[0][1] }) : picked.length ? this.t("ds_clean_n", { n: picked.length }) : this.t(mower ? "dp_vac_start" : "ds_clean_all");
    const go = () => {
      if (!picked.length) return this.call(String(can.start));
      this.call("clean_area", { cleaning_area_id: picked.map(([id]) => id) });
      this._picked = new Set();
    };
    return html`<div class="pair">${can.start || picked.length ? html`<button class="main strong" @click=${() => void this.guard(verb, go)}>${verb}</button>` : nothing}${home}</div>`;
  }

  // --- cameras ---

  /** Its picture, whole; a tap opens Home Assistant's own view of the camera (#844). */
  private picture(id: string | null, still: string | null) {
    const live = this._live && this.liveOf === id ? this._live : null;
    if (!live && !still) return html`<div class="cam"><span>${this.t("state_unavailable")}</span></div>`;
    const label = `${this.name}: ${this.t("camera_live")}`;
    return whole({
      src: still,
      cls: "cam",
      live,
      inner: html`${live ? html`<small>${this.t("dp_cam_live")}</small>` : html`<span class="else">${this.t("state_unavailable")}</span>`}${id ? html`<button class="open" aria-label=${label} title=${this.t("camera_live")} @click=${() => openMoreInfo(this, id)}></button>` : nothing}`,
    });
  }

  private cameraMain() {
    if (this.args.noLook) return nothing;
    return this.main(this.t("through_camera"), () => this.dispatchEvent(new CustomEvent("camera-look", { detail: { entity: this.args.entity }, bubbles: true, composed: true })), true);
  }

  // --- locks ---

  private lock(st: HassEntity) {
    if (!["locked", "locking", "jammed"].includes(st.state)) return this.tile(stateText(this.hass, st), null, true);
    // a lock that wants a code gets it in Home Assistant's own dialog
    const open = () => (st.attributes.code_format ? this.settings() : this.call("unlock"));
    const ask = async () => (await this.question(this.t("door_unlock_confirm", { name: this.name }), this.t("door_unlock_btn"))) && open();
    return html`<h3d-slide-act .label=${this.t("ds_unlock")} @act=${open} @ask=${() => void ask()}></h3d-slide-act>`;
  }

  // --- plugs, fans, the rest ---

  private plug(st: HassEntity) {
    const id = powerSensorOf(this.hass, st.entity_id);
    const w = id ? readPower(this.hass.states[id]) : null;
    return w === null ? this.tile(stateText(this.hass, st), null, isActive(st)) : this.tile(formatPower(this.hass, Math.max(0, w)), this.t("ds_now"), st.state === "on");
  }

  private fan(st: HassEntity) {
    const a = st.attributes;
    const on = st.state === "on";
    const n = fanSpeeds(a.percentage_step);
    const say = (v: number) => (n <= 12 ? this.t("fan_speed_of", { n: v, all: n }) : `${speedPercent(v, n)} %`);
    const modes = Array.isArray(a.preset_modes) ? (a.preset_modes as string[]).slice(0, 6) : [];
    return html`${Number(a.supported_features ?? 0) & 1
        ? this.bar({ value: on ? fanSpeed(a.percentage, n) : 0, max: n, label: this.t("ds_speed"), text: (v) => (v < 1 ? this.t(on && !a.percentage ? "state_on" : "state_off") : say(Math.round(v))), set: (v) => void this.guard(this.t(v < 1 ? "tv_off" : "tv_on"), () => this.call("set_percentage", { percentage: speedPercent(Math.round(v), n) })) })
        : this.tile(this.t(on ? "state_on" : "state_off"), null, on)}
      ${modes.length ? html`<div class="chips roll">${modes.map((m) => this.chip(this.programme(st, m), on && m === a.preset_mode, () => this.call("set_preset_mode", { preset_mode: m })))}</div>` : nothing}`;
  }

  private humidifier(st: HassEntity) {
    const a = st.attributes;
    if (typeof a.humidity !== "number") return this.tile(stateText(this.hass, st), null, st.state === "on");
    return this.bar({ value: a.humidity as number, min: Number(a.min_humidity ?? 0), max: Number(a.max_humidity ?? 100), label: this.t("ds_humidity"), set: (v) => this.call("set_humidity", { humidity: Math.round(v) }) });
  }

  /** A value with its unit as people read it: 21.4 °C, 1240 W. */
  private reading(st: HassEntity): string {
    const n = Number(st.state);
    if (st.state.trim() === "" || !Number.isFinite(n)) return stateText(this.hass, st);
    const unit = String(st.attributes.unit_of_measurement ?? "");
    return `${formatNumber(this.hass, n, Math.abs(n) >= 100 ? 0 : 1)}${unit ? ` ${unit}` : ""}`;
  }

  private select(st: HassEntity) {
    const list = Array.isArray(st.attributes.options) ? (st.attributes.options as string[]).slice(0, 24) : [];
    return html`<div class="chips wrap">${list.map((o) => this.chip(o.replace(/_/g, " "), o === st.state, () => void this.guard(o, () => this.call("select_option", { option: o }))))}</div>`;
  }

  private number(st: HassEntity) {
    const a = st.attributes;
    const unit = String(a.unit_of_measurement ?? "");
    const step = Number(a.step ?? 1) || 1;
    const digits = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
    return this.bar({ value: Number(st.state), min: Number(a.min ?? 0), max: Number(a.max ?? 100), step, label: this.name, text: (v) => `${formatNumber(this.hass, v, digits)}${unit ? ` ${unit}` : ""}`, set: (v) => void this.guard(this.t("action_confirm_ok"), () => this.call("set_value", { value: Number(v.toFixed(4)) })) });
  }

  // --- cars ---

  /** `st`: what the car itself is linked to; it speaks for a car that tells neither its charge nor how far it goes. */
  private car(car: CarState, st: HassEntity) {
    const e = car.entities;
    const can = (id: string | null): id is string => !!id && /^(switch|input_boolean|fan|light|climate|lock)\./.test(id);
    const flip = (id: string, on: boolean) => this.call(on ? "turn_on" : "turn_off", {}, id, id.startsWith("climate.") ? "climate" : "homeassistant");
    const bolt = async () => {
      const id = e.lock!;
      if (car.locked && !(await this.question(this.t("car_unlock_confirm"), this.t("car_unlock_btn")))) return;
      if (id.startsWith("lock.")) this.call(car.locked ? "unlock" : "lock", {}, id);
      else flip(id, !car.locked);
    };
    const range = car.range !== null ? `${formatNumber(this.hass, car.range, 0)} ${car.rangeUnit}` : "";
    return html`${car.soc !== null
        ? this.bar({ fixed: true, value: car.soc, label: this.t("dp_vac_battery"), text: (v) => [`${Math.round(v)} %`, range].filter(Boolean).join(" · ") })
        : range || car.charging || isUnavailable(st)
          ? this.tile(range || this.t(car.charging ? "car_charging_short" : "state_unavailable"), null, car.charging)
          : this.tile(stateText(this.hass, st), null, isActive(st))}
      ${can(e.lock) || can(e.climate)
        ? html`<div class="rooms">
            ${can(e.lock) ? this.chip(this.t(car.locked ? "car_unlock_btn" : "car_lock_btn"), false, () => void bolt()) : nothing}
            ${can(e.climate) ? this.chip(this.t(car.climateOn ? "car_climate_off" : "car_climate_on"), !!car.climateOn, () => flip(e.climate!, !car.climateOn)) : nothing}
          </div>`
        : nothing}`;
  }

  private carNow(): CarState | null {
    const { car, building } = this.args;
    const f = car && building.floors.flatMap((x) => x.furniture).find((x) => x.id === car);
    return f ? carState(this.hass, f) : null;
  }

  private carMain(car: CarState, st: HassEntity) {
    const id = car.entities.charging;
    const flips = (x: string) => /^(switch|input_boolean)\./.test(x);
    if (!id || !flips(id)) return car.soc === null && car.range === null && !car.charging && flips(st.entity_id) && !isUnavailable(st) ? this.powerButton(st.state === "on") : nothing;
    return this.main(this.t(car.charging ? "car_charge_stop" : "car_charge_start"), () => this.call(car.charging ? "turn_off" : "turn_on", {}, id, "homeassistant"), !car.charging);
  }

  // --- 3D printers ---

  private printer({ info, details: read }: NonNullable<SheetArgs["printer"]>) {
    const details = read(this.hass);
    const still = info.camera ? stillUrl(this.hass.states[info.camera], this._tick) : info.pictureUrl;
    const busy = info.phase === "printing" || info.phase === "paused";
    const left = details.remaining !== null ? this.t("ds_left", { time: durationText(details.remaining) }) : "";
    return html`${still || this._live ? this.picture(info.camera, still) : nothing}
      ${busy && info.progress !== null
        ? this.bar({ fixed: true, thin: !!still, value: info.progress, label: this.t("printer_progress"), text: (v) => [`${Math.round(v)} %`, left].filter(Boolean).join(" · ") })
        : still
          ? nothing
          : this.tile(info.status || this.t("printer_no_status"), details.job, info.phase === "finished")}`;
  }

  private printerMain({ info }: NonNullable<SheetArgs["printer"]>) {
    const b = printerButtons(this.hass, info.linked);
    const paused = info.phase === "paused";
    const id = paused ? (b.resume ?? b.pause) : info.phase === "printing" ? b.pause : null;
    if (!id) return nothing;
    const act = async () => (paused || (await this.question(this.t("ds_ask_pause"), this.t("dp_vac_pause")))) && this.call("press", {}, id);
    return this.main(this.t(paused ? "dp_vac_resume" : "dp_vac_pause"), () => void act(), paused);
  }

  // --- all of it ---

  private past() {
    const { entity } = this.args;
    const unit = /^(climate|water_heater)\./.test(entity) ? "°" : String(this.hass.states[entity]?.attributes.unit_of_measurement ?? "");
    return html`<h3d-device-hours .hass=${this.hass} .hours=${this._hours} .unit=${unit}></h3d-device-hours>`;
  }

  /** The large control and the main button. */
  private parts(kind: SheetKind, st: HassEntity): [unknown, unknown] {
    const { printer, viewOnly, pulse } = this.args;
    const car = this.carNow();
    if (kind === "camera") return [this.picture(st.entity_id, isUnavailable(st) ? null : stillUrl(st, this._tick)), isUnavailable(st) ? nothing : this.cameraMain()];
    if (viewOnly) return [this.tile(stateText(this.hass, st), null, isActive(st)), nothing];
    if (kind === "car") return car ? [this.car(car, st), this.carMain(car, st)] : [nothing, nothing];
    if (kind === "printer") return [this.printer(printer!), this.printerMain(printer!)];
    const domain = domainOf(st.entity_id);
    if (pulse) {
      const verb = this.t("ds_move");
      // a pulse switch turns itself off again: it is only ever switched on
      return [nothing, this.main(verb, () => void this.guard(verb, () => this.call(domain === "switch" ? "turn_on" : "press")), true)];
    }
    if (kind === "button") {
      const push = /button$/.test(domain);
      const verb = this.t(push ? "ds_press" : "dp_vac_start");
      return [nothing, this.main(verb, () => void this.guard(verb, () => this.call(push ? "press" : "turn_on")), true)];
    }
    if (isUnavailable(st)) return [this.tile(this.t("state_unavailable"), null, false), nothing];
    switch (kind) {
      case "light":
        return [this.light(st), this.powerButton(st.state === "on")];
      case "climate": {
        const h = heatOf(st, tempUnit(this.hass));
        return [this.climate(st, h), this.climateMain(st, h)];
      }
      case "cover":
        return [this.cover(st), this.coverMain(st)];
      case "media":
        return [this.media(st), this.mediaMain(st)];
      case "vacuum":
        return [this.vacuum(st), this.vacuumMain(st)];
      case "lock": {
        const verb = this.t("door_lock_btn");
        return [this.lock(st), st.state === "unlocked" || st.state === "open" ? this.main(verb, () => void this.guard(verb, () => this.call("lock")), true) : nothing];
      }
      case "switch": {
        if (domain !== "valve") return [this.plug(st), this.powerButton(st.state === "on")];
        const shut = st.state === "closed";
        const verb = this.t(shut ? "cover_open" : "cover_close");
        return [this.plug(st), this.main(verb, () => void this.guard(verb, () => this.call(shut ? "open_valve" : "close_valve")), shut)];
      }
      case "fan":
        return [this.fan(st), this.powerButton(st.state === "on")];
      case "humidifier":
        return [this.humidifier(st), this.powerButton(st.state === "on")];
      case "sensor": {
        // a charger says first what it does; its own figure (the energy of this charge) stands under it
        const c = this.args.charger;
        if (c?.text) return [html`${this.tile(c.text, c.from.includes(st.entity_id) ? null : this.reading(st), c.on)}${this.past()}`, nothing];
        return [html`${this.tile(this.reading(st), null, domain === "binary_sensor" && st.state === "on")}${this.past()}`, nothing];
      }
      case "select":
        return [this.select(st), nothing];
      case "number":
        return [this.number(st), nothing];
      default:
        return [this.tile(stateText(this.hass, st), null, isActive(st)), nothing];
    }
  }

  /** The line under the name: where it is and what it does. */
  private line(kind: SheetKind, st: HassEntity): string {
    const lang = this.hass.language;
    // "Lounge · on": a state is a small word in the middle of a line (German nouns keep their capital)
    const soft = (s: string) => (/^\p{Lu}\p{Ll}/u.test(s) && !/^de/.test(lang ?? "") ? s.charAt(0).toLocaleLowerCase(lang) + s.slice(1) : s);
    const { room } = this.plan;
    const { printer } = this.args;
    const car = this.carNow();
    const parts: (string | null)[] = [room && !this.name.toLocaleLowerCase(lang).includes(room.toLocaleLowerCase(lang)) ? room : null];
    if (kind === "printer") parts.push(soft(printer!.info.status || this.t("printer_no_status")), printer!.details(this.hass).job);
    else if (kind === "car") {
      const c = car;
      if (c) parts.push(c.away, c.charging ? [this.t("car_charging_short"), c.chargingW ? formatPower(this.hass, c.chargingW) : ""].filter(Boolean).join(" ") : null, c.locked === null ? null : soft(this.t(c.locked ? "state_locked" : "state_unlocked")));
    } else if (kind === "button" || kind === "camera" || kind === "number") return parts.filter(Boolean).join(" · ");
    else if (isUnavailable(st)) parts.push(soft(this.t("state_unavailable")));
    else if (kind === "climate") {
      const h = heatOf(st, tempUnit(this.hass));
      parts.push(h.now !== null ? this.t("ds_temp_now", { temp: this.degrees(h.now) }) : null, !h.on ? null : h.action === "heating" ? this.t("ds_warming") : h.action === "cooling" ? this.t("ds_cooling") : null);
    } else if (kind === "vacuum") {
      const n = vacuumRun(this.hass, st).battery;
      parts.push(soft(this.vacuumWord(st.state)), n === null ? null : n >= 100 ? this.t("ds_battery_full") : this.t("ds_battery", { n }));
    } else if (kind === "sensor") {
      const at = Date.parse((st as { last_changed?: string }).last_changed ?? "");
      if (st.entity_id.startsWith("binary_sensor.") && Number.isFinite(at)) parts.push(this.t("ds_since", { time: formatTime(at, timeStyleOf(this.hass)) }));
    } else if (kind === "media") parts.push(soft(/^(playing|paused|idle|on|off|standby)$/.test(st.state) ? this.t(st.state === "standby" ? "state_off" : (`state_${st.state}` as I18nKey)) : stateText(this.hass, st)));
    else if (kind === "light" || kind === "fan") parts.push(soft(this.t(st.state === "on" ? "state_on" : "state_off")));
    else parts.push(soft(stateText(this.hass, st)));
    return parts.filter(Boolean).join(" · ");
  }

  /** The quiet button at the lower left: what this kind needs second. */
  private second(kind: SheetKind, st: HassEntity) {
    if (this.args.viewOnly) return html`<span></span>`;
    if (kind === "vacuum" && domainOf(st.entity_id) === "vacuum" && vacuumControls(st).locate) return html`<button class="more" @click=${() => this.call("locate")}>${this.t("ds_find")}</button>`;
    if (kind === "media" && !["off", "standby", "unavailable", "unknown"].includes(st.state) && Number(st.attributes.supported_features ?? 0) & 256) return html`<button class="more" @click=${() => this.power(false)}>${this.t("tv_off")}</button>`;
    if (["sensor", "camera", "button", "printer", "car", "select", "media", "vacuum"].includes(kind)) return html`<span></span>`;
    return html`<button class="more" aria-expanded=${this._past} @click=${() => (this._past = !this._past)}>${this._past ? `‹ ${this.t("back")}` : this.t("ds_last")}</button>`;
  }

  protected render() {
    if (!this.args || !this.hass) return nothing;
    const { entity, car, printer, building, at, items } = this.args;
    this.plan = planOf(building, entity, at, items);
    const st = this.hass.states[entity] ?? (car || printer ? ({ entity_id: entity, state: "unknown", attributes: {} } as unknown as HassEntity) : undefined);
    if (!st) return nothing;
    const kind = this.kind;
    const [control, main] = this.parts(kind, st);
    const icon = kind === "printer" ? PRINTER : kind === "car" ? CAR : (/^binary_sensor\./.test(entity) && readingIcon(st.attributes.device_class)) || (this.opensWindow(st) && readingIcon("window")) || iconPath(symbolOf(st));
    const lit = kind === "printer" ? printer!.info.phase === "printing" : kind === "car" ? !!this.carNow()?.charging : (this.args.charger?.on ?? isActive(st));
    return html`<section class="box k-${kind}" role="dialog" aria-label=${this.name} tabindex="-1" ${modalFocus()}>
      ${frameHead({ icon: svg(icon, 30), on: lit, name: this.name, line: this.line(kind, st), close: this.t("close"), onClose: () => this.close() })}
      ${this.args.parts ? html`<div class="chips parts">${this.args.parts.map((p) => this.chip(p.name, p.id === entity, () => p.id !== entity && this.dispatchEvent(new CustomEvent("part", { detail: p.id }))))}</div>` : nothing}
      <div class="body">${this._past ? this.past() : control}</div>
      ${main === nothing ? nothing : html`<div class="act">${main as TemplateResult}</div>`}
      <footer>${this.second(kind, st)}<button class="more" @click=${() => this.settings()}>${this.t(kind === "printer" ? "details" : "ds_all")} ›</button></footer>
    </section>`;
  }

  static styles = sheetStyles;
}

defineElement("h3d-device-sheet", Fp3dDeviceSheet);
