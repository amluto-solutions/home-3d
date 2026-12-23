// Quick menu at a device (long press in 3D): a ring of colours around a power button for lights,
// up/stop/down for blinds, on/off for switches, with a slider and a way to the full details.

import { cssUrl } from "../css-url.ts";
import { defineElement } from "../define.ts";
import { css, html, LitElement, nothing } from "lit";
import { type CarState, coverControls, coverTiltButtons, entityName, isUnavailable, kindOf, slatTilt } from "../devices.ts";
import { askConfirm } from "../ask.ts";
import { callServiceSafe } from "../failure.ts";
import "./ask-dialog.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { openMoreInfo, stateText } from "../markers.ts";
import { tokens } from "../styles.ts";
import type { HassEntity, HomeAssistant } from "../types.ts";

const COLORS: [number, number, number][] = [
  [255, 181, 71],
  [255, 236, 210],
  [55, 224, 255],
  [91, 124, 255],
  [190, 90, 255],
  [255, 95, 210],
  [255, 70, 70],
  [120, 255, 150],
];
const KELVINS = [2200, 2700, 3200, 4000, 5000, 6500];
const COVER_OPEN_TILT = 16;
const COVER_CLOSE_TILT = 32;
const COVER_SET_TILT = 128;

import { coverPositionable, lightAbilities } from "../light-abilities.ts";
export { coverPositionable, lightAbilities };

/**
 * What the big cover button does (#251), from coverControls: open or close for covers that can, else the slats of a
 * tilt-only blind (by its tilt position), else position 0 or 100; null when the cover can do none of those (no button).
 * `slatInvert`: the window turns the slats round ("Invert slats", the cover reports 0 for open slats, #453): a
 * tilt-only blind then reads and sends its tilt the other way.
 */
export function coverToggle(st: HassEntity, slatInvert = false): { service: string; data?: Record<string, unknown>; open: boolean } | null {
  const c = coverControls(st);
  const num = (v: unknown) => (typeof v === "number" ? v : null);
  const pos = num(st.attributes.current_position);
  const tilt = slatTilt(st, slatInvert);
  const closedState = st.state === "closed";
  if (c.open || c.close) {
    const want = pos !== null ? pos < 50 : closedState;
    return (want ? c.open : !c.close) ? { service: "open_cover", open: true } : { service: "close_cover", open: false };
  }
  if (c.position) return pos! < 50 ? { service: "set_cover_position", data: { position: 100 }, open: true } : { service: "set_cover_position", data: { position: 0 }, open: false };
  if (c.tiltOpen || c.tiltClose) {
    const want = tilt !== null ? tilt < 50 : closedState;
    return (want ? c.tiltOpen : !c.tiltClose) ? { service: "open_cover_tilt", open: true } : { service: "close_cover_tilt", open: false };
  }
  const raw = (shown: number) => (slatInvert ? 100 - shown : shown);
  if (c.tiltPosition) return tilt! < 50 ? { service: "set_cover_tilt_position", data: { tilt_position: raw(100) }, open: true } : { service: "set_cover_tilt_position", data: { tilt_position: raw(0) }, open: false };
  return null;
}

export class Fp3dQuickMenu extends LitElement {
  static properties = {
    hass: { attribute: false },
    entity: { attribute: false },
    car: { attribute: false },
    presets: { attribute: false },
    confirmSwitch: { type: Boolean },
    doorLock: { type: Boolean },
    noLook: { type: Boolean },
    slatInvert: { type: Boolean },
    low: { type: Boolean, reflect: true },
    _tick: { state: true },
  };

  declare hass: HomeAssistant;
  declare entity: string;
  /** Cars: the car behind a parking spot's pin – its menu replaces the entity's. */
  declare car: CarState | null;
  /** Klang & Kino: stations and playlists to start on a speaker. */
  declare presets: { id: string; label: string; type: string; content: string }[];
  /** Ask before the power button switches. */
  declare confirmSwitch: boolean;
  /** The smart lock of a door that was tapped (#682): lock or unlock, always asking first. */
  declare doorLock: boolean;
  /** The camera cockpit is unlocked (otherwise the look-through button shows a lock). */
  /** The 2D plan (#41) has no camera to look through: the button stays away. */
  declare noLook: boolean;
  /** The window of this blind turns its slats' tilt round ("Invert slats", #453): shown and sent the other way. */
  declare slatInvert: boolean;
  /** Tablet level: no blur behind the menu. */
  declare low: boolean;
  /** Bumped every few seconds while a camera menu is open, so its snapshot refreshes. */
  private declare _tick: number;
  private tickTimer: ReturnType<typeof setInterval> | undefined;

  connectedCallback(): void {
    super.connectedCallback();
    this._tick = 0;
    this.tickTimer = setInterval(() => {
      if (kindOf(this.entity) === "camera" && !document.hidden) this._tick++;
    }, 3000);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this.tickTimer);
  }

  /** Snapshot of a camera, refreshed while the menu is open; a tap opens the live view. */
  private renderCamera(st: HassEntity) {
    const picture = st.attributes.entity_picture as string | undefined;
    const src = picture ? (picture.startsWith("data:") ? picture : `${picture}${picture.includes("?") ? "&" : "?"}fp3d=${this._tick}`) : null;
    return html`<button class="qm-camera" title=${this.t("camera_live")} @click=${() => this.details()}>
        ${src ? html`<img src=${src} alt=${entityName(this.hass, this.entity)} />` : html`<span class="qm-note">${stateText(this.hass, st)}</span>`}
      </button>
      ${this.noLook
        ? nothing
        : html`<button class="qm-details qm-look" @click=${() => this.dispatchEvent(new CustomEvent("camera-look", { detail: { entity: this.entity }, bubbles: true, composed: true }))}>
            ${this.t("through_camera")}
          </button>`}`;
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  /** Ask before switching when the device is marked so (power and lock buttons; sliders and colours never ask). */
  private async ask(): Promise<boolean> {
    return !this.confirmSwitch || (await this.question(this.t("confirm_switch", { name: entityName(this.hass, this.entity) })));
  }

  /** Runs `act` once the switch question (if any) is answered yes. */
  private async guarded(act: () => unknown): Promise<void> {
    if (await this.ask()) act();
  }

  /** A slider of a blind that asks first: the move is sent after a yes, the slider goes back to where it was after a no (#648). */
  private moveSlider(e: Event, was: number, send: (value: number) => unknown): void {
    const input = e.target as HTMLInputElement;
    const value = Number(input.value);
    void this.ask().then((yes) => {
      if (yes) send(value);
      else input.value = String(was);
    });
  }

  /** A yes / no question in the app's own dialog (#59). */
  private question(text: string): Promise<boolean> {
    return askConfirm(text, { ok: this.t("action_confirm_ok"), cancel: this.t("cancel") });
  }

  private call(domain: string, service: string, data: Record<string, unknown> = {}): void {
    callServiceSafe(this.hass, domain, service, { entity_id: this.entity, ...data }, (error) => this.t("service_failed", { error }));
  }

  private close(): void {
    this.dispatchEvent(new CustomEvent("close", { bubbles: true, composed: true }));
  }

  private details(): void {
    openMoreInfo(this, this.entity);
    this.close();
  }

  /** Buttons spread on a ring around the centre. */
  private ring(items: ReturnType<typeof html>[]) {
    const n = items.length;
    return items.map((item, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      return html`<div class="qm-at" style="left:${50 + Math.cos(a) * 39}%;top:${50 + Math.sin(a) * 39}%">${item}</div>`;
    });
  }

  private renderLight(st: HassEntity) {
    const can = lightAbilities(st);
    const on = st.state === "on";
    const pct = on && typeof st.attributes.brightness === "number" ? Math.round((st.attributes.brightness as number) / 2.55) : on ? 100 : 0;
    const swatches = can.color
      ? COLORS.map(
          (c) => html`<button class="qm-swatch" style="background:rgb(${c.join(",")})" aria-label=${`RGB ${c.join(", ")}`} @click=${() => this.call("light", "turn_on", { rgb_color: c })}></button>`,
        )
      : can.temp
        ? KELVINS.map(
            (k) => html`<button class="qm-swatch" style="background:${kelvinCss(k)}" aria-label=${`${k} K`} @click=${() => this.call("light", "turn_on", { color_temp_kelvin: k })}></button>`,
          )
        : [];
    return html`<div class="qm-ring ${swatches.length ? "" : "qm-ring-small"}">
        ${this.ring(swatches)}
        <button class="qm-power ${on ? "qm-on" : ""}" aria-pressed=${on} @click=${() => void this.guarded(() => this.call("light", "toggle"))}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v8M6.3 6.8a8 8 0 1 0 11.4 0" /></svg>
          <b>${on ? `${pct} %` : this.t("qm_off")}</b>
        </button>
      </div>
      ${can.dim
        ? html`<input
            class="qm-slider"
            type="range"
            min="1"
            max="100"
            .value=${String(Math.max(1, pct))}
            aria-label=${this.t("brightness")}
            @change=${(e: Event) => this.call("light", "turn_on", { brightness_pct: Number((e.target as HTMLInputElement).value) })}
          />`
        : nothing}`;
  }

  private renderCover(st: HassEntity) {
    const pos = typeof st.attributes.current_position === "number" ? (st.attributes.current_position as number) : null;
    const moving = st.state === "opening" || st.state === "closing";
    const setPos = coverPositionable(st);
    const c = coverControls(st);
    const toggle = coverToggle(st, this.slatInvert);
    // like the colour ring of lights: open and close, positions in between and stop around the blind
    const slot = (label: string, aria: string, action: () => void, active = false) =>
      html`<button class="qm-swatch qm-slot ${active ? "qm-slot-on" : ""}" aria-label=${aria} @click=${action}>${label}</button>`;
    const at = (p: number) => pos !== null && Math.abs(pos - p) < 3;
    const ring = [
      // moving asks first when the blind is marked so; stopping never asks
      ...(c.open ? [slot("▲", this.t("cover_open"), () => void this.guarded(() => this.call("cover", "open_cover")), at(100))] : []),
      ...(setPos ? [75, 50].map((p) => slot(`${p}`, `${p} %`, () => void this.guarded(() => this.call("cover", "set_cover_position", { position: p })), at(p))) : []),
      ...(c.close ? [slot("▼", this.t("cover_close"), () => void this.guarded(() => this.call("cover", "close_cover")), at(0))] : []),
      ...(setPos ? [25].map((p) => slot(`${p}`, `${p} %`, () => void this.guarded(() => this.call("cover", "set_cover_position", { position: p })), at(p))) : []),
      ...(c.stop ? [slot("■", this.t("cover_stop"), () => this.call("cover", "stop_cover"), moving)] : []),
    ];
    // the centre shows the blind: its closed part fills from the top
    const closed = pos === null ? (st.state === "closed" ? 100 : 0) : 100 - pos;
    return html`<div class="qm-ring">
        ${this.ring(ring)}
        ${toggle || (moving && c.stop)
          ? html`<button
          class="qm-power qm-blind ${closed < 100 ? "qm-on" : ""}"
          style="--closed:${closed}%"
          aria-label=${moving && c.stop ? this.t("cover_stop") : toggle!.service.includes("tilt") ? this.t(toggle!.open ? "cover_tilt_open" : "cover_tilt_close") : toggle!.open ? this.t("cover_open") : this.t("cover_close")}
          @click=${() => (moving && c.stop ? this.call("cover", "stop_cover") : void this.guarded(() => this.call("cover", toggle!.service, toggle!.data)))}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 4h16M5 4v15M19 4v15M7 8h10M7 12h10M7 16h10" /></svg>
          <b>${pos !== null ? `${Math.round(pos)} %` : stateText(this.hass, st)}</b>
        </button>`
          : nothing}
      </div>
      ${setPos
        ? html`<input
            class="qm-slider"
            type="range"
            min="0"
            max="100"
            .value=${String(pos ?? 0)}
            aria-label=${this.t("position")}
            @change=${(e: Event) => this.moveSlider(e, pos ?? 0, (v) => this.call("cover", "set_cover_position", { position: v }))}
          />`
        : nothing}
      ${this.renderTilt(st)}`;
  }

  /** Slats of a venetian blind or a Raffstore: a tilt slider when the cover sets a tilt position, else open/close tilt buttons. */
  private renderTilt(st: HassEntity) {
    const features = ((st.attributes.supported_features as number) ?? 0) | 0;
    const tilt = slatTilt(st, this.slatInvert);
    const raw = (shown: number) => (this.slatInvert ? 100 - shown : shown);
    if (features & COVER_SET_TILT && tilt !== null)
      return html`<label class="qm-tilt"
        ><span>${this.t("cover_tilt")} · ${Math.round(tilt)} %</span>
        <input
          class="qm-slider"
          type="range"
          min="0"
          max="100"
          .value=${String(tilt)}
          aria-label=${this.t("cover_tilt")}
          @change=${(e: Event) => this.moveSlider(e, tilt, (v) => this.call("cover", "set_cover_tilt_position", { tilt_position: raw(v) }))}
      /></label>`;
    if (coverTiltButtons(st))
      return html`<div class="qm-tilt-buttons">
        ${features & COVER_OPEN_TILT ? html`<button class="qm-swatch qm-slot" @click=${() => void this.guarded(() => this.call("cover", "open_cover_tilt"))}>${this.t("cover_tilt_open")}</button>` : nothing}
        ${features & COVER_CLOSE_TILT ? html`<button class="qm-swatch qm-slot" @click=${() => void this.guarded(() => this.call("cover", "close_cover_tilt"))}>${this.t("cover_tilt_close")}</button>` : nothing}
      </div>`;
    return nothing;
  }

  /** Cars: lock and unlock (unlocking asks first), climate, charging; the charge and range on top. */
  private renderCar(car: CarState) {
    const e = car.entities;
    const svc = (domain: string, service: string, id: string, data: Record<string, unknown> = {}) => callServiceSafe(this.hass, domain, service, { entity_id: id, ...data }, (error) => this.t("service_failed", { error }));
    const lockId = e.lock;
    const lockIsLock = !!lockId && lockId.startsWith("lock.");
    // anything that switches on and off (a switch, an input_boolean helper …) goes through homeassistant.turn_on/off
    const onOff = (id: string) => /^(switch|input_boolean|fan|light)\./.test(id);
    const climId = e.climate;
    const climIsClimate = !!climId && climId.startsWith("climate.");
    const chargeId = e.charging && onOff(e.charging) ? e.charging : null;
    const line = [car.soc !== null ? `${Math.round(car.soc)} %` : null, car.range !== null ? `${Math.round(car.range)} ${car.rangeUnit}` : null, car.charging ? `⚡ ${this.t("car_charging_short")}` : car.plugged ? "🔌" : null].filter(Boolean).join(" · ");
    return html`<p class="qm-car-line">${line || stateText(this.hass, this.hass.states[this.entity])}</p>
      <div class="qm-car">
        ${lockIsLock || (lockId && onOff(lockId))
          ? html`<button
              class="qm-swatch qm-slot ${car.locked ? "qm-slot-on" : ""}"
              @click=${() =>
                car.locked
                  ? void this.question(this.t("car_unlock_confirm")).then((yes) => yes && (lockIsLock ? svc("lock", "unlock", lockId!) : svc("homeassistant", "turn_off", lockId!)))
                  : lockIsLock
                    ? svc("lock", "lock", lockId!)
                    : svc("homeassistant", "turn_on", lockId!)}
            >
              ${car.locked ? `🔓 ${this.t("car_unlock_btn")}` : `🔒 ${this.t("car_lock_btn")}`}
            </button>`
          : nothing}
        ${climId
          ? html`<button class="qm-swatch qm-slot ${car.climateOn ? "qm-slot-on" : ""}" @click=${() => (climIsClimate ? svc("climate", car.climateOn ? "turn_off" : "turn_on", climId) : svc("homeassistant", car.climateOn ? "turn_off" : "turn_on", climId))}>
              ${car.climateOn ? `❄ ${this.t("car_climate_off")}` : `🌡 ${this.t("car_climate_on")}`}
            </button>`
          : nothing}
        ${chargeId
          ? html`<button class="qm-swatch qm-slot ${car.charging ? "qm-slot-on" : ""}" @click=${() => svc("homeassistant", car.charging ? "turn_off" : "turn_on", chargeId)}>
              ${car.charging ? `⏹ ${this.t("car_charge_stop")}` : `⚡ ${this.t("car_charge_start")}`}
            </button>`
          : nothing}
        ${!lockIsLock && !climId && !chargeId ? html`<p class="qm-note">${this.t("car_no_controls")}</p>` : nothing}
      </div>`;
  }

  /** Klang & Kino: a media player – cover in the middle, play/pause on it, previous and next around, the volume below. */
  private renderMedia(st: HassEntity) {
    const a = st.attributes;
    const playing = st.state === "playing";
    const off = st.state === "off" || st.state === "standby";
    const vol = typeof a.volume_level === "number" ? Math.round((a.volume_level as number) * 100) : null;
    const title = [a.media_title, a.media_artist].filter((x) => typeof x === "string" && x).join(" · ");
    const picture = typeof a.entity_picture === "string" ? (a.entity_picture as string) : null;
    return html`<div class="qm-media">
        <button class="qm-swatch qm-slot" aria-label=${this.t("previous")} ?disabled=${off} @click=${() => this.call("media_player", "media_previous_track")}>⏮</button>
        <button class="qm-power qm-media-main ${playing ? "qm-on" : ""}" aria-label=${this.t("play_pause")} style=${picture ? `background-image:${cssUrl(picture)}` : ""} @click=${() => this.call("media_player", off ? "turn_on" : playing ? "media_pause" : "media_play")}>
          <span>${off ? "⏻" : playing ? "⏸" : "▶"}</span>
        </button>
        <button class="qm-swatch qm-slot" aria-label=${this.t("next")} ?disabled=${off} @click=${() => this.call("media_player", "media_next_track")}>⏭</button>
      </div>
      ${title ? html`<p class="qm-media-title">${title}</p>` : nothing}
      ${vol !== null
        ? html`<input
            class="qm-slider"
            type="range"
            min="0"
            max="100"
            .value=${String(vol)}
            aria-label=${this.t("volume")}
            @change=${(e: Event) => this.call("media_player", "volume_set", { volume_level: Number((e.target as HTMLInputElement).value) / 100 })}
          />`
        : nothing}
      ${this.renderPlay(st)}`;
  }

  /** Klang & Kino: start something – the player's own sources (Sonos favourites, inputs) and the plan's stations. */
  private renderPlay(st: HassEntity) {
    const sources = Array.isArray(st.attributes.source_list) ? (st.attributes.source_list as string[]).slice(0, 10) : [];
    const presets = this.presets ?? [];
    if (!sources.length && !presets.length) return nothing;
    const current = st.attributes.source;
    return html`<p class="qm-play-head">${this.t("media_play_head")}</p>
      <div class="qm-play">
        ${presets.map(
          (p) => html`<button class="qm-chip" @click=${() => this.call("media_player", "play_media", { media_content_type: p.type, media_content_id: p.content })}>
            ▶ ${p.label}
          </button>`,
        )}
        ${sources.map(
          (src) => html`<button class="qm-chip ${src === current ? "qm-chip-on" : ""}" @click=${() => this.call("media_player", "select_source", { source: src })}>${src}</button>`,
        )}
      </div>`;
  }

  /** A door's smart lock: one button that locks or unlocks by the state, asking first either way (#682). */
  private renderDoorLock(st: HassEntity) {
    const locked = st.state === "locked" || st.state === "locking" || st.state === "jammed";
    const name = entityName(this.hass, this.entity);
    const act = async () => {
      if (!(await this.question(this.t(locked ? "door_unlock_confirm" : "door_lock_confirm", { name })))) return;
      this.call("lock", locked ? "unlock" : "lock");
      this.close();
    };
    return html`<p class="qm-car-line">${stateText(this.hass, st)}</p>
      <div class="qm-car">
        <button class="qm-swatch qm-slot ${locked ? "qm-slot-on" : ""}" @click=${act}>${locked ? `🔓 ${this.t("door_unlock_btn")}` : `🔒 ${this.t("door_lock_btn")}`}</button>
      </div>`;
  }

  private renderToggle(st: HassEntity) {
    const on = st.state === "on" || st.state === "unlocked" || st.state === "playing";
    const domain = st.entity_id.split(".")[0];
    return html`<div class="qm-ring qm-ring-small">
      <button
        class="qm-power ${on ? "qm-on" : ""}"
        aria-pressed=${on}
        @click=${() => void this.guarded(() => (domain === "lock" ? this.call("lock", on ? "lock" : "unlock") : this.call("homeassistant", "toggle")))}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v8M6.3 6.8a8 8 0 1 0 11.4 0" /></svg>
        <b>${stateText(this.hass, st)}</b>
      </button>
    </div>`;
  }

  protected render() {
    const st = this.hass?.states[this.entity];
    if (!st) return nothing;
    const kind = kindOf(this.entity);
    const body = this.car
      ? this.renderCar(this.car)
      : isUnavailable(st)
      ? html`<p class="qm-note">${stateText(this.hass, st)}</p>`
      : this.doorLock && kind === "lock"
        ? this.renderDoorLock(st)
      : kind === "light"
        ? this.renderLight(st)
        : kind === "cover"
          ? this.renderCover(st)
          : kind === "camera"
            ? this.renderCamera(st)
            : kind === "media"
              ? this.renderMedia(st)
              : this.renderToggle(st);
    return html`<div class="qm" role="dialog" aria-label=${entityName(this.hass, this.entity)}>
      <button class="qm-x" aria-label=${this.t("close")} title=${this.t("close")} @click=${() => this.close()}>✕</button>
      <div class="qm-title">${entityName(this.hass, this.entity)}</div>
      ${body}
      <button class="qm-details" @click=${() => this.details()}>${this.t("details")} …</button>
    </div>`;
  }

  static styles = [
    tokens,
    css`
    .qm {
      position: relative;
    }
    .qm-x {
      position: absolute;
      right: 6px;
      top: 6px;
      z-index: 1;
      width: 36px;
      height: 36px;
      border: 0;
      border-radius: 50%;
      background: none;
      color: inherit;
      font-size: 14px;
      cursor: pointer;
    }
    .qm-play-head {
      margin: 10px 0 4px;
      font-size: 11px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      opacity: 0.7;
    }
    .qm-play {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      max-height: 110px;
      overflow-y: auto;
    }
    .qm-chip {
      border: 1px solid rgba(160, 240, 255, 0.35);
      border-radius: 999px;
      padding: 5px 10px;
      background: rgba(8, 16, 34, 0.55);
      color: inherit;
      font: inherit;
      font-size: 12.5px;
      cursor: pointer;
    }
    .qm-chip-on {
      border-color: var(--fp3d-accent, #37e0ff);
      color: var(--fp3d-accent, #37e0ff);
    }
      .qm-camera {
        display: block;
        width: 100%;
        padding: 0;
        margin: 6px 0 8px;
        border: 0;
        border-radius: 12px;
        overflow: hidden;
        background: #000;
        cursor: pointer;
      }
      .qm-camera img {
        display: block;
        width: 100%;
        aspect-ratio: 16 / 9;
        object-fit: cover;
      }
      .qm:has(.qm-camera) {
        width: 300px;
      }
      .qm {
        width: 232px;
        padding: 12px 14px 10px;
        border-radius: 22px;
        background: var(--fp3d-chrome);
        box-shadow: var(--fp3d-shadow), 0 0 0 1px var(--fp3d-line);
        backdrop-filter: blur(10px);
      }
      :host([low]) .qm {
        backdrop-filter: none;
        box-shadow: 0 0 0 1px var(--fp3d-line);
        animation: none;
        color: var(--fp3d-text);
        text-align: center;
        animation: qm-in 140ms ease-out;
      }
      @keyframes qm-in {
        from {
          opacity: 0;
          transform: scale(0.85);
        }
      }
      .qm-title {
        padding: 0 28px;
        font: 700 14.5px var(--fp3d-title-font);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .qm-ring {
        position: relative;
        width: 196px;
        height: 196px;
        margin: 6px auto 4px;
        display: grid;
        place-items: center;
      }
      .qm-ring-small {
        height: 110px;
      }
      .qm-at {
        position: absolute;
        transform: translate(-50%, -50%);
      }
      .qm-swatch {
        width: 34px;
        height: 34px;
        border: 2px solid rgba(255, 255, 255, 0.25);
        border-radius: 50%;
        cursor: pointer;
        box-shadow: 0 0 12px rgba(0, 0, 0, 0.35);
      }
      .qm-swatch:active {
        transform: scale(0.9);
      }
      .qm-power {
        display: grid;
        place-items: center;
        gap: 2px;
        width: 88px;
        height: 88px;
        border: 0;
        border-radius: 50%;
        background: var(--fp3d-bg2, #16223a);
        color: var(--fp3d-muted);
        box-shadow: inset 0 0 0 2px var(--fp3d-line);
        cursor: pointer;
        font: inherit;
      }
      .qm-power b {
        font: 700 15px var(--fp3d-title-font);
        color: var(--fp3d-text);
      }
      .qm-power small {
        font-size: 11px;
      }
      .qm-on {
        color: #1a1204;
        background: var(--fp3d-warm);
        box-shadow: 0 0 24px rgba(255, 181, 71, 0.55);
      }
      .qm-on b {
        color: #1a1204;
      }
      .qm-slot {
        display: grid;
        place-items: center;
        border-color: var(--fp3d-line);
        background: var(--fp3d-bg2, #16223a);
        color: var(--fp3d-text);
        font: 700 12px var(--fp3d-title-font);
      }
      .qm-slot-on {
        background: var(--fp3d-accent);
        color: var(--fp3d-accent-text);
        border-color: transparent;
        box-shadow: 0 0 14px rgba(55, 224, 255, 0.45);
      }
      /* the blind: its closed part covers the circle from the top, the open part glows like daylight */
      .qm-blind.qm-on {
        background: linear-gradient(to bottom, #1e2c4c var(--closed), #9fd9ff var(--closed));
        box-shadow: 0 0 22px rgba(120, 200, 255, 0.4);
        color: #06101f;
      }
      .qm-blind b {
        text-shadow: 0 0 6px rgba(0, 0, 0, 0.6);
        color: #fff;
      }
      .qm-round {
        width: 46px;
        height: 46px;
        border: 0;
        border-radius: 50%;
        background: var(--fp3d-accent);
        color: var(--fp3d-accent-text);
        font-size: 17px;
        cursor: pointer;
      }
      .qm-car-line {
        margin: 2px 0 8px;
        text-align: center;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }
      .qm-car {
        display: grid;
        gap: 6px;
        justify-items: stretch;
      }
      .qm-car .qm-slot {
        width: auto;
        padding: 6px 10px;
        font-size: 13px;
      }
      .qm-media {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        margin: 6px 0;
      }
      .qm-media-main {
        width: 64px;
        height: 64px;
        border-radius: 50%;
        background-size: cover;
        background-position: center;
        position: relative;
      }
      .qm-media-main span {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        font-size: 22px;
        text-shadow: 0 0 6px rgba(0, 0, 0, 0.8);
        color: #fff;
      }
      .qm-media .qm-slot {
        width: auto;
        padding: 0 10px;
      }
      .qm-media-title {
        margin: 2px 0 4px;
        text-align: center;
        font-size: 12px;
        opacity: 0.85;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .qm-tilt {
        display: grid;
        gap: 4px;
        margin-top: 8px;
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .qm-tilt-buttons {
        display: flex;
        gap: 6px;
        justify-content: center;
        margin-top: 8px;
      }
      .qm-tilt-buttons .qm-slot {
        width: auto;
        padding: 0 10px;
        font-size: 12px;
      }
      .qm-slider {
        width: 100%;
        margin: 4px 0 6px;
        accent-color: var(--fp3d-accent);
      }
      .qm-look {
        display: block;
        width: 100%;
        margin-top: -4px;
      }
      .qm-details {
        border: 0;
        background: none;
        color: var(--fp3d-accent);
        font: inherit;
        font-size: 13px;
        padding: 6px;
        cursor: pointer;
      }
      .qm-note {
        color: var(--fp3d-muted);
      }
    @media (pointer: coarse) {
      .qm-swatch {
        min-width: 44px;
        min-height: 44px;
      }
    }
    `,
  ];
}

function kelvinCss(k: number): string {
  const t = Math.min(1, Math.max(0, (k - 2200) / 4300));
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
  return `rgb(${mix(255, 200)},${mix(170, 225)},${mix(80, 255)})`;
}

defineElement("fp3d-quick-menu", Fp3dQuickMenu);
