// The TV view (#764): what is on, large, and the TV's remote. A chunk of its own (view3d.ts loads it with the first tap on
// a TV or its card). The logic (which entities, which commands) is tv-remote.ts's; here is the picture, the buttons, the
// keys and holding one down. It closes with ✕, a tap outside, Escape, Back (the 3D view's back layer) and, when this
// device set a time for larger cards, by itself.
//
// Few buttons, no labels: every button has its name for a screen reader and as a tooltip. A phone gets a full-height
// sheet with the remote at the thumb, a wider screen a panel with the picture beside the remote.

import { css, html, LitElement, nothing, svg, type PropertyValues, type TemplateResult } from "lit";
import { askConfirm } from "../ask.ts";
import { devicePref, ZOOM_CLOSE_KEY, zoomCloseMs } from "../card-times.ts";
import { defineElement } from "../define.ts";
import { modalFocus } from "../dialog-focus.ts";
import { stillUrl } from "../device-popup-model.ts";
import { errorText, showFailure } from "../failure.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { liveCamera, type LiveCamera } from "../live-camera.ts";
import type { Building } from "../model.ts";
import { tokens } from "../styles.ts";
import { tvInfo, tvPlace, type Call, type TvInfo } from "../tv-remote.ts";
import type { HomeAssistant } from "../types.ts";
import "./ask-dialog.ts";

type Button = keyof TvInfo["calls"];

/** What the 3D view hands over (view3d.ts tvArgs). */
export interface TvArgs {
  hass: HomeAssistant | undefined;
  building: Building | null;
  links: ReadonlyMap<string, { entity: string | null }> | null;
  /** The entities that ask before they switch. */
  asks: ReadonlySet<string>;
  /** Only looking: the past, or a card that switches nothing. */
  locked: boolean;
  /** The past: a camera has no picture of it. */
  past: boolean;
  /** The moment shown (ms). */
  now: number;
}

/** Whose own tap action counts for this player's TV: the player's, then those of the other players of the same TV. */
export function tvOwners(a: TvArgs, id: string): string[] {
  const place = tvPlace(a.hass!, a.building, a.links, id);
  return [id, ...(place.item ? [`item:${place.item.id}`] : []), ...place.players];
}

const info = (a: TvArgs, id: string): TvInfo => {
  const place = tvPlace(a.hass!, a.building, a.links, id);
  const tv = tvInfo(a.hass!, place, a.now);
  const asks = [...place.players, String(tv.power?.data.entity_id)].some((e) => a.asks.has(e));
  return { ...tv, camera: a.past ? null : tv.camera, ask: tv.ask || asks };
};

/** Sends a command; a refused one shows why. False: it did not work. */
async function send(hass: HomeAssistant, call: Call): Promise<boolean> {
  try {
    await hass.callService(call.domain, call.service, call.data, undefined, false);
    return true;
  } catch (err) {
    showFailure(translate(hass, "service_failed", { error: errorText(err) }));
    return false;
  }
}

/** Turns the TV on or off, asking first where it is marked so. False: nothing was sent. */
async function power(hass: HomeAssistant, tv: TvInfo): Promise<boolean> {
  if (!tv.power) return false;
  if (tv.ask && !(await askConfirm(translate(hass, "confirm_switch", { name: tv.name }), { ok: translate(hass, "action_confirm_ok"), cancel: translate(hass, "cancel") }))) return false;
  return send(hass, tv.power);
}

/** The power button of the TV's card: the same as the one in the view. */
export function pressPower(a: TvArgs, id: string): void {
  if (a.hass && !a.locked) void power(a.hass, info(a, id));
}

/** The view of a player's TV, drawn by the 3D view. It reads the states in the 3D view's render, so a change of one draws it again. */
export function renderTv(a: TvArgs, id: string, close: () => void) {
  if (!a.hass) return nothing;
  const tv = info(a, id);
  return html`<fp3d-tv-view .hass=${a.hass} .tv=${tv} .locked=${a.locked} .cameraState=${tv.camera ? a.hass.states[tv.camera] : undefined} @close=${close}></fp3d-tv-view>`;
}

const icon = (d: TemplateResult, size = 24) =>
  svg`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const POWER = svg`<path d="M12 3.5v8M7 6.5a8 8 0 1 0 10 0"/>`;
const PAUSED = svg`<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="2.6"/>`;

const MUTED = svg`<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>`;

const BUTTONS: Record<Button, [I18nKey, TemplateResult]> = {
  up: ["tv_key_up", svg`<path d="m6 15 6-6 6 6"/>`],
  down: ["tv_key_down", svg`<path d="m6 9 6 6 6-6"/>`],
  left: ["tv_key_left", svg`<path d="m15 6-6 6 6 6"/>`],
  right: ["tv_key_right", svg`<path d="m9 6 6 6-6 6"/>`],
  ok: ["tv_key_ok", svg``],
  back: ["back", svg`<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>`],
  home: ["tv_key_home", svg`<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5"/>`],
  menu: ["tv_key_menu", svg`<path d="M5 7h14M5 12h14M5 17h14"/>`],
  rewind: ["tv_key_rewind", svg`<path d="M11 6.5 4 12l7 5.5zM20 6.5 13 12l7 5.5z"/>`],
  forward: ["tv_key_forward", svg`<path d="m4 6.5 7 5.5-7 5.5zM13 6.5l7 5.5-7 5.5z"/>`],
  play_pause: ["play_pause", svg`<path d="M8 5v14l11-7z"/>`],
  previous: ["previous", svg`<path d="M18 6v12l-9-6zM6 6v12"/>`],
  next: ["next", svg`<path d="M6 6v12l9-6zM18 6v12"/>`],
  volume_up: ["tv_key_volume_up", svg`<path d="M12 6v12M6 12h12"/>`],
  volume_down: ["tv_key_volume_down", svg`<path d="M6 12h12"/>`],
  mute: ["tv_key_mute", svg`<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>`],
};

/** The computer's keys while the view is open. */
const KEYBOARD: Record<string, Button> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "ok", Backspace: "back" };
/** Held down, these go on. */
const REPEATS: ReadonlySet<Button> = new Set(["up", "down", "left", "right", "volume_up", "volume_down"]);
const HOLD_MS = 450;
const REPEAT_MS = 180;
/** A finger that was never seen to lift stops here. */
const HOLD_MAX_MS = 12000;

/** "4:05" or "1:02:09". */
export function clock(seconds: number): string {
  const s = Math.floor(seconds);
  const two = (n: number) => String(n).padStart(2, "0");
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

export class Fp3dTvView extends LitElement {
  static properties = {
    hass: { attribute: false },
    tv: { attribute: false },
    locked: { attribute: false },
    cameraState: { attribute: false },
    _waiting: { state: true },
    _live: { state: true },
    _broken: { state: true },
    _tick: { state: true },
  };

  declare hass: HomeAssistant;
  declare tv: TvInfo;
  declare locked: boolean;
  /** The state of the camera, for its still. */
  declare cameraState: HomeAssistant["states"][string] | undefined;
  /** The power button was pressed and the TV has not answered yet. */
  private declare _waiting: boolean;
  private declare _live: LiveCamera | null;
  /** The picture that did not load. */
  private declare _broken: string | null;
  private declare _tick: number;
  private liveOf: string | null = null;
  /** When `tv` came (for the running progress). */
  private since = 0;
  private sending = 0;
  private lastSent = 0;
  /** When the power button was pressed. */
  private pressed = 0;
  private hold: { timer: ReturnType<typeof setTimeout>; from: number } | null = null;
  /** The source list was opened with a pointer. */
  private picked = false;
  /** Until when a click belongs to a press that acted already (it follows the lifted finger, or never comes). */
  private acted = 0;
  private waitTimer: ReturnType<typeof setTimeout> | undefined;
  private closeTimer: ReturnType<typeof setTimeout> | undefined;
  private ticker: ReturnType<typeof setInterval> | undefined;

  constructor() {
    super();
    this.locked = false;
    this._waiting = false;
    this._live = null;
    this._broken = null;
    this._tick = 0;
    for (const type of ["pointerdown", "keydown"]) this.addEventListener(type, () => this.arm(), { passive: true });
  }

  connectedCallback(): void {
    super.connectedCallback();
    // the house behind stays still: a drag on the view is its own (viewer/controls.ts)
    this.setAttribute("data-own-pointer", "");
    addEventListener("keydown", this.onKey, true);
    addEventListener("blur", this.letGo);
    // the running time, and a camera's next still
    this.ticker = setInterval(() => {
      if (!document.hidden && (this.tv?.progress?.running || (this.tv?.camera && !this._live))) this._tick++;
    }, 1000);
    this.arm();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    removeEventListener("keydown", this.onKey, true);
    removeEventListener("blur", this.letGo);
    this.letGo();
    clearInterval(this.ticker);
    clearTimeout(this.waitTimer);
    clearTimeout(this.closeTimer);
    // the stream ends with the view
    this._live = null;
    this.liveOf = null;
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (!changed.has("tv")) return;
    this.since = Date.now();
    const was = changed.get("tv") as TvInfo | undefined;
    if (was && was.on !== this.tv.on && this._waiting) this.free(1500 - (Date.now() - this.pressed));
    // a button that went from under the finger is no longer held
    if (!this.tv.on) this.letGo();
  }

  protected updated(): void {
    if (this._live) this._live.hass = this.hass;
    const camera = this.tv.camera;
    if (camera === this.liveOf) return;
    this.liveOf = camera;
    this._live = null;
    if (camera)
      liveCamera(this.hass, camera).then(
        (el) => this.liveOf === camera && this.isConnected && (this._live = el),
        () => undefined,
      );
  }

  private t(key: I18nKey): string {
    return translate(this.hass, key);
  }

  /** Closes by itself after this device's time for larger cards; each touch starts it again. */
  private arm(): void {
    clearTimeout(this.closeTimer);
    const ms = zoomCloseMs(devicePref(ZOOM_CLOSE_KEY));
    if (ms) this.closeTimer = setTimeout(() => this.close(), ms);
  }

  private close(): void {
    this.dispatchEvent(new CustomEvent("close"));
  }

  // --- pressing ---

  private async press(key: Button): Promise<void> {
    const call = this.tv.calls[key];
    if (!call || this.locked) return;
    this.lastSent = Date.now();
    this.sending++;
    const ok = await send(this.hass, call);
    this.sending--;
    if (!ok) this.letGo();
  }

  /** The next of a held key: only when the last ones arrived, so nothing goes on after the finger lifts. */
  private again(key: Button): void {
    if (this.sending < 2 && Date.now() - this.lastSent >= REPEAT_MS - 20) void this.press(key);
  }

  private down(key: Button, e: PointerEvent): void {
    if (e.button !== 0) return;
    this.letGo();
    this.acted = 0;
    if (!REPEATS.has(key)) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    this.acted = Infinity;
    void this.press(key);
    const from = Date.now();
    const next = () => {
      if (!this.hold || Date.now() - from > HOLD_MAX_MS) return this.letGo();
      this.again(key);
      this.hold.timer = setTimeout(next, REPEAT_MS);
    };
    this.hold = { from, timer: setTimeout(next, HOLD_MS) };
  }

  private readonly letGo = (): void => {
    if (!this.hold) return;
    clearTimeout(this.hold.timer);
    this.hold = null;
    this.acted = Date.now() + 500;
  };

  /** A click acts, unless its press did already (a keyboard and a screen reader send the click alone). */
  private clicked(key: Button): void {
    if (Date.now() >= this.acted) void this.press(key);
    this.acted = 0;
  }

  private readonly onKey = (e: KeyboardEvent): void => {
    const path = e.composedPath();
    const at = path[0] as HTMLElement;
    // a question on top of the view has its own keys
    if (!path.includes(this) && at !== document.body && at !== document.documentElement) return;
    // Escape is the 3D view's (view-windows.ts): it closes what is on top, one step per press
    if (e.key === "Tab" || e.key === "Escape" || e.ctrlKey || e.metaKey || e.altKey) return;
    // nothing pressed here reaches the 3D view, the search or Home Assistant's shortcuts
    e.stopPropagation();
    this.arm();
    const key = KEYBOARD[e.key];
    if (!key || !this.tv.on || !this.tv.calls[key] || this.locked || at.matches?.("select")) return;
    // Enter on a button that was reached with Tab presses that button
    if (key === "ok" && at.matches?.("button")) return;
    e.preventDefault();
    if (!e.repeat) void this.press(key);
    else if (REPEATS.has(key)) this.again(key);
  };

  private async onPower(): Promise<void> {
    if (this._waiting) return;
    this._waiting = true;
    this.pressed = Date.now();
    // a TV takes its time; a second press meanwhile (or a double click) would undo the first
    this.free(8000);
    if (!(await power(this.hass, this.tv))) this.free(0);
  }

  private free(ms: number): void {
    clearTimeout(this.waitTimer);
    if (ms <= 0) this._waiting = false;
    else this.waitTimer = setTimeout(() => (this._waiting = false), ms);
  }

  /** A mouse press moves no focus: Enter and the arrows go on meaning the TV's, not the button pressed last. */
  private readonly noFocus = (e: Event): void => {
    if ((e.composedPath()[0] as Element).matches("select")) return;
    e.preventDefault();
    if (this.shadowRoot?.activeElement?.matches("select")) this.toBox();
  };

  private toBox(): void {
    this.renderRoot.querySelector<HTMLElement>(".box")?.focus();
  }

  private onSource(e: Event): void {
    // chosen with a finger or the mouse: the arrow keys are the TV's again
    if (this.picked) this.toBox();
    this.picked = false;
    const source = this.tv.source;
    if (source) void send(this.hass, { domain: "media_player", service: "select_source", data: { entity_id: source.entity, source: (e.target as HTMLSelectElement).value } });
  }

  // --- drawing ---

  private key(key: Button, cls = "") {
    if (!this.tv.calls[key]) return nothing;
    const [name, path] = BUTTONS[key];
    const label = this.t(name);
    const pressed = key === "mute" ? this.tv.muted : null;
    return html`<button
      class="key ${cls || key}"
      title=${label}
      aria-label=${label}
      aria-pressed=${pressed ?? nothing}
      @pointerdown=${(e: PointerEvent) => this.down(key, e)}
      @pointerup=${this.letGo}
      @pointercancel=${this.letGo}
      @contextmenu=${(e: Event) => e.preventDefault()}
      @click=${() => this.clicked(key)}
    >
      ${key === "ok" ? label : icon(key === "play_pause" && this.tv.playing ? PAUSED : key === "mute" && this.tv.muted ? MUTED : path)}
    </button>`;
  }

  private row(cls: string, keys: Button[]) {
    return keys.some((k) => this.tv.calls[k]) ? html`<div class="row ${cls}">${keys.map((k) => this.key(k))}</div>` : nothing;
  }

  private powerButton(big: boolean) {
    if (!this.tv.power || this.locked) return nothing;
    const label = this.t(this.tv.on ? "tv_off" : "tv_on");
    return html`<button class=${big ? "power big" : "power"} title=${label} aria-label=${label} aria-busy=${this._waiting} @click=${() => void this.onPower()}>${icon(POWER, big ? 40 : 24)}</button>`;
  }

  /** The TV's screen: the camera that sees it, else the picture of what is on, else the app's or the title's name. */
  private screen() {
    const tv = this.tv;
    const still = stillUrl(this.cameraState, this._tick);
    if (this._live || still) return html`<div class="screen">${this._live ?? html`<img src=${still!} alt="" />`}</div>`;
    if (!tv.on) return html`<div class="screen dark">${this.powerButton(true)}<span>${this.t(tv.away ? "state_unavailable" : "state_off")}</span></div>`;
    if (tv.picture && tv.picture !== this._broken) return html`<div class="screen"><img src=${tv.picture} alt="" @error=${() => (this._broken = tv.picture)} /></div>`;
    return html`<div class="screen name"><b>${tv.app || tv.title || this.t("state_on")}</b></div>`;
  }

  private nowOn() {
    const { title, sub, app, picture, camera, progress, on } = this.tv;
    if (!on) return nothing;
    const pos = progress ? Math.min(progress.dur, progress.pos + (progress.running ? (Date.now() - this.since) / 1000 : 0)) : 0;
    // without a title and a picture the screen itself names the app
    const line = [sub, (title || picture || camera) && app].filter(Boolean).join(" · ");
    return html`${title || line ? html`<div class="now">${title ? html`<h3>${title}</h3>` : nothing}${line ? html`<p>${line}</p>` : nothing}</div>` : nothing}
      ${progress
        ? html`<div class="progress"><span class="bar"><i style="width:${((100 * pos) / progress.dur).toFixed(2)}%"></i></span><small>${clock(pos)} / ${clock(progress.dur)}</small></div>`
        : nothing}`;
  }

  private remote() {
    const { calls, volume, source, remote } = this.tv;
    if (this.locked || !this.tv.on) return nothing;
    const sound = calls.volume_up || calls.mute;
    return html`<div class="remote" role="group" aria-label=${this.t("tv_remote")}>
      ${remote ? html`<div class="pad">${this.key("up")}${this.key("left")}${this.key("ok")}${this.key("right")}${this.key("down")}</div>` : nothing}
      ${this.row("nav", ["back", "home", "menu"])} ${this.row("play", ["rewind", "previous", "play_pause", "forward", "next"])}
      ${sound
        ? html`<div class="row sound">${this.key("volume_down")}<span class="level">${this.key("mute")}${volume === null ? nothing : html`<small>${volume} %</small>`}</span>${this.key("volume_up")}</div>`
        : nothing}
      ${source
        ? html`<label class="source"
            ><span>${this.t("tv_source")}</span
            ><select @pointerdown=${() => (this.picked = true)} @change=${(e: Event) => this.onSource(e)}>
              ${source.list.includes(source.now) ? nothing : html`<option value="" disabled selected>–</option>`}
              ${source.list.map((s) => html`<option value=${s} ?selected=${s === source.now}>${s}</option>`)}
            </select></label
          >`
        : nothing}
    </div>`;
  }

  protected render() {
    if (!this.tv) return nothing;
    const { on, name, remote, camera } = this.tv;
    const close = this.t("close");
    // the dark screen has the power button in its middle; with a camera's picture there it stands in the head, as while the TV is on
    const head = on || !!this._live || !!(camera && this.cameraState?.attributes.entity_picture);
    return html`<div class="dim" @click=${() => this.close()}></div>
      <section class="box ${on && !this.locked ? (remote ? "wide" : "") : "rest"}" role="dialog" aria-modal="true" aria-label=${name} tabindex="-1" @mousedown=${this.noFocus} ${modalFocus()}>
        <header>
          ${head ? this.powerButton(false) : nothing}
          <h2>${name}</h2>
          <button class="x" title=${close} aria-label=${close} @click=${() => this.close()}>${icon(svg`<path d="M6 6l12 12M18 6 6 18"/>`)}</button>
        </header>
        <div class="see">${this.screen()}${this.nowOn()}</div>
        ${this.remote()}
      </section>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        position: fixed;
        inset: 0;
        z-index: 40;
        display: grid;
        place-items: center;
        font-size: 14px;
        --soft: color-mix(in srgb, var(--fp3d-text) 8%, transparent);
        --press: color-mix(in srgb, var(--fp3d-text) 20%, transparent);
      }
      .dim {
        position: absolute;
        inset: 0;
        background: rgba(2, 8, 20, 0.55);
      }
      .box {
        position: relative;
        display: grid;
        grid-template: auto minmax(0, 1fr) / minmax(0, 1fr);
        gap: 16px;
        box-sizing: border-box;
        width: min(560px, 100vw - 48px);
        max-height: calc(100% - 48px);
        padding: 12px 16px 20px;
        border-radius: 24px;
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
        outline: none;
        animation: up 160ms ease-out;
      }
      .wide {
        grid-template: auto minmax(0, auto) / minmax(0, 1fr) 264px;
        column-gap: 32px;
        width: min(1060px, 100vw - 48px);
        padding-inline: 20px 24px;
      }
      @keyframes up {
        from {
          opacity: 0;
          transform: translateY(12px);
        }
      }
      header {
        grid-column: 1 / -1;
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 48px;
      }
      h2 {
        flex: 1;
        min-width: 0;
        margin: 0;
        font: 700 19px var(--fp3d-title-font);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      button,
      select {
        font: inherit;
        color: inherit;
        border: 0;
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
        -webkit-user-select: none;
        user-select: none;
      }
      button {
        display: grid;
        place-items: center;
        min-width: 48px;
        min-height: 48px;
        padding: 0;
        border-radius: 999px;
        background: var(--soft);
      }
      button:active {
        background: var(--press);
      }
      @media (hover: hover) {
        button:hover:not(:active) {
          background: color-mix(in srgb, var(--fp3d-text) 13%, transparent);
        }
      }
      button:focus-visible,
      select:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
      .x {
        background: none;
      }
      .power[aria-busy="true"] {
        animation: wait 1.2s ease-in-out infinite alternate;
      }
      @keyframes wait {
        to {
          opacity: 0.35;
        }
      }
      .see {
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-height: 0;
      }
      /* a television stays dark in the light looks too */
      .screen {
        position: relative;
        display: grid;
        place-items: center;
        width: 100%;
        aspect-ratio: 16 / 9;
        min-height: 0;
        border-radius: 14px;
        overflow: hidden;
        background: #0a0e15;
        color: #dfe6ee;
        box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
      }
      .screen > * {
        max-width: 100%;
        max-height: 100%;
      }
      .screen img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
      }
      .name b {
        padding: 0 24px;
        font: 700 clamp(22px, 4vw, 34px) / 1.2 var(--fp3d-title-font);
        text-align: center;
        overflow-wrap: anywhere;
      }
      .dark {
        align-content: center;
        gap: 14px;
        color: #a9b6c6;
      }
      .big {
        width: 96px;
        height: 96px;
        background: rgba(255, 255, 255, 0.1);
        color: #fff;
      }
      h3 {
        margin: 0;
        font: 600 18px/1.3 var(--fp3d-font);
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        overflow: hidden;
      }
      .now p {
        margin: 2px 0 0;
        color: var(--fp3d-muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      small {
        font-size: 13px;
        color: var(--fp3d-muted);
        font-variant-numeric: tabular-nums;
      }
      .progress {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .bar {
        flex: 1;
        height: 4px;
        border-radius: 4px;
        background: var(--press);
        overflow: hidden;
      }
      .bar i {
        display: block;
        height: 100%;
        background: var(--fp3d-accent);
      }
      .remote {
        display: grid;
        align-content: start;
        justify-items: center;
        gap: 14px;
      }
      .pad {
        display: grid;
        grid-template: repeat(3, 68px) / repeat(3, 68px);
        grid-template-areas: ". up ." "left ok right" ". down .";
        border-radius: 50%;
        background: var(--soft);
        touch-action: none;
      }
      .pad .key {
        background: none;
        touch-action: none;
      }
      .pad .key:active {
        background: var(--press);
      }
      .up {
        grid-area: up;
      }
      .down {
        grid-area: down;
      }
      .left {
        grid-area: left;
      }
      .right {
        grid-area: right;
      }
      .pad .ok {
        grid-area: ok;
        background: var(--fp3d-chrome-solid);
        font-weight: 600;
        font-size: 16px;
      }
      .row {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: 1fr;
        align-items: start;
        justify-items: center;
        gap: 12px;
        width: 204px;
      }
      .row .key {
        width: 56px;
        height: 52px;
        border-radius: 18px;
      }
      .sound .key,
      .play .key:not(.play_pause) {
        background: none;
      }
      .sound .key:active,
      .play .key:active {
        background: var(--press);
      }
      .level {
        display: grid;
        justify-items: center;
      }
      .level small {
        margin-top: -8px;
        pointer-events: none;
      }
      .mute[aria-pressed="true"] {
        color: var(--fp3d-accent);
      }
      .source {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        max-width: 264px;
        color: var(--fp3d-muted);
      }
      select {
        flex: 1;
        min-width: 0;
        height: 44px;
        padding: 0 12px;
        border-radius: 14px;
        background: var(--soft);
        color: var(--fp3d-text);
      }
      option {
        background: var(--fp3d-chrome-solid);
        color: var(--fp3d-text);
      }
      /* a phone: the whole height, the remote at the thumb */
      @media (max-width: 640px) {
        :host {
          place-items: stretch;
        }
        .box {
          grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr);
          width: 100%;
          height: 100%;
          max-height: none;
          gap: 12px;
          padding: calc(8px + env(safe-area-inset-top)) 16px calc(20px + env(safe-area-inset-bottom));
          border-radius: 0;
        }
        .see {
          justify-content: center;
        }
        .screen {
          flex: 0 1 auto;
          aspect-ratio: auto;
          height: min((100vw - 32px) * 0.5625, 100%);
        }
        .rest .screen {
          flex: 1;
          height: auto;
        }
        .remote {
          gap: 12px;
        }
        .row {
          width: 264px;
        }
        .row .key {
          width: 76px;
        }
      }
      @media (max-width: 640px) and (max-height: 720px) {
        .pad {
          grid-template-rows: repeat(3, 56px);
          border-radius: 40px;
        }
        .remote {
          gap: 8px;
        }
      }
      /* a phone on its side: the pad beside its rows */
      @media (min-width: 641px) and (max-height: 560px) {
        .box {
          width: 100%;
          height: 100%;
          max-height: none;
          padding: 4px calc(20px + env(safe-area-inset-right)) 12px calc(20px + env(safe-area-inset-left));
          gap: 4px 20px;
          border-radius: 0;
        }
        .wide {
          grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) 406px;
        }
        .screen {
          flex: 0 1 auto;
          aspect-ratio: auto;
          height: 100%;
        }
        .wide .remote {
          grid-template-columns: 186px 204px;
          align-content: center;
          align-items: center;
          gap: 8px 16px;
        }
        .wide .pad {
          grid-row: 1 / span 4;
          grid-template-rows: repeat(3, 62px);
          grid-template-columns: repeat(3, 62px);
        }
        .source span {
          display: none;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .box,
        .power[aria-busy="true"] {
          animation: none;
        }
        .power[aria-busy="true"] {
          opacity: 0.5;
        }
      }
    `,
  ];
}

defineElement("fp3d-tv-view", Fp3dTvView);
