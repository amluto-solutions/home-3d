// The TV view (#764): what is on, large, and the TV's remote. The picture is the artwork of what plays, else a screenshot
// where the TV gives one (#843); it follows the player's own address of it, so nothing is asked here that Home Assistant
// did not take by itself. A TV that is off shows the same remote, resting, over "Turn on". A chunk of its own (view3d.ts loads it with the first tap on
// a TV or its card). The logic (which entities, which commands) is tv-remote.ts's; here is the picture, the buttons, the
// keys and holding one down. It closes with ✕, pulled down, with a tap on the house, Escape, Back (the 3D view's back
// layer) and, when this device set a time for larger cards, by itself.
//
// It has the frame of every other device's sheet (sheet-frame.ts, #809): over the tab bar on a phone, at the side on a
// wide window. In it the remote as one holds it: the sound at the left of the arrows, back and home at their right.
// Every button without a word has its name for a screen reader and as a tooltip.

import { css, html, LitElement, nothing, svg, type PropertyValues, type TemplateResult } from "lit";
import { askConfirm } from "../ask.ts";
import { devicePref, ZOOM_CLOSE_KEY, zoomCloseMs } from "../card-times.ts";
import { defineElement } from "../define.ts";
import { iconPath } from "../icons.ts";
import { modalFocus } from "../dialog-focus.ts";
import { openMoreInfo } from "../markers.ts";
import { frameCss, frameHead, type GrowFrom, SheetFrame } from "../sheet-frame.ts";
import { stillUrl } from "../device-popup-model.ts";
import { planOf } from "../device-sheet-model.ts";
import { errorText, showFailure } from "../failure.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { liveCamera, type LiveCamera } from "../live-camera.ts";
import type { Building } from "../model.ts";
import { tokens } from "../styles.ts";
import { TURNING, tvInfo, tvPlace, type Call, type Source, type TvInfo } from "../tv-remote.ts";
import type { HomeAssistant } from "../types.ts";
import { tvArt, whole, wholeCss } from "../whole-picture.ts";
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
  /** Where the player stands. */
  at?: { floorId: string; roomId: string | null } | null;
  /** What stands over the picture (view3d.ts overView). */
  over?: (() => Iterable<Element | null | undefined>) | null;
  /** The card it grows out of. */
  from?: GrowFrom | null;
}

/** Whose own tap action counts for this player's TV: the player's, then those of the other players of the same TV. */
export function tvOwners(a: TvArgs, id: string): string[] {
  const place = tvPlace(a.hass!, a.building, a.links, id);
  return [id, ...(place.item ? [`item:${place.item.id}`] : []), ...place.players];
}

const info = (a: TvArgs, id: string): TvInfo => {
  const place = tvPlace(a.hass!, a.building, a.links, id);
  const tv = tvInfo(a.hass!, place, a.now, a.past);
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

/** Two presses closer together than this are one double click. */
const DOUBLE_MS = 700;
const lastPower = new Map<string, number>();
/** On, or on its way there: the next press turns it off. */
const isOn = (tv: Pick<TvInfo, "on" | "turning">): boolean => (tv.turning ? tv.turning === "on" : tv.on);

/** Turns the TV on or off, asking first where it is marked so. It says that it is on its way until the TV has done it (tv-remote.ts). */
async function power(hass: HomeAssistant, tv: TvInfo): Promise<void> {
  if (!tv.power) return;
  // the second half of a double click would undo the first; a later press while it turns is the way back (#899)
  if (Date.now() - (lastPower.get(tv.name) ?? 0) < DOUBLE_MS) return;
  lastPower.set(tv.name, Date.now());
  const verb = translate(hass, isOn(tv) ? "tv_off" : "tv_on");
  if (tv.ask && !(await askConfirm(translate(hass, "ds_ask", { verb, name: tv.name }), { ok: verb, cancel: translate(hass, "cancel") }))) return;
  const failed = tv.pressed();
  if (!(await send(hass, tv.power))) failed();
}

/** The power button of the TV's card: the same as the one in the view. */
export function pressPower(a: TvArgs, id: string): void {
  if (a.hass && !a.locked) void power(a.hass, info(a, id));
}

/** The view of a player's TV, drawn by the 3D view. It reads the states in the 3D view's render, so a change of one draws it again. */
export function renderTv(a: TvArgs, id: string, close: () => void) {
  if (!a.hass) return nothing;
  const tv = info(a, id);
  return html`<h3d-tv-view .hass=${a.hass} .tv=${tv} .locked=${a.locked} .cameraState=${tv.camera ? a.hass.states[tv.camera] : undefined} .player=${id} .room=${(a.building && planOf(a.building, id, a.at ?? null).room) || ""} .over=${a.over ?? null} .from=${a.from ?? null} @close=${close}></h3d-tv-view>`;
}

const icon = (d: TemplateResult, size = 24) =>
  svg`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const POWER = svg`<path d="M12 3.5v8M7 6.5a8 8 0 1 0 10 0"/>`;
const PAUSED = svg`<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="2.6"/>`;

const SCREEN = svg`<rect x="3" y="5" width="18" height="12" rx="1.6"/><path d="M8 20.5h8"/>`;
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
    player: { attribute: false },
    room: { attribute: false },
    over: { attribute: false },
    from: { attribute: false },
    _live: { state: true },
    _broken: { state: true },
    _shown: { state: true },
    _tick: { state: true },
  };

  declare hass: HomeAssistant;
  declare tv: TvInfo;
  declare locked: boolean;
  /** The state of the camera, for its still. */
  declare cameraState: HomeAssistant["states"][string] | undefined;
  /** Whose details "All settings" opens. */
  declare player: string;
  /** The room it stands in. */
  declare room: string;
  /** What stands over the picture (sheet-frame.ts). */
  declare over: (() => Iterable<Element | null | undefined>) | null;
  /** The card it grows out of (sheet-frame.ts). */
  declare from: GrowFrom | null;
  private declare _live: LiveCamera | null;
  /** The picture that did not load. */
  private declare _broken: string | null;
  /** The last picture that has loaded: until there is one its place has the sign of a TV. */
  private declare _shown: string | null;
  private declare _tick: number;
  private liveOf: string | null = null;
  /** When `tv` came (for the running progress). */
  private since = 0;
  private sending = 0;
  private lastSent = 0;
  /** The question before the power button is open. */
  private asking = false;
  private hold: { timer: ReturnType<typeof setTimeout>; from: number } | null = null;
  /** Until when a click belongs to a press that acted already (it follows the lifted finger, or never comes). */
  private acted = 0;
  private closeTimer: ReturnType<typeof setTimeout> | undefined;
  private ticker: ReturnType<typeof setInterval> | undefined;

  constructor() {
    super();
    this.locked = false;
    this.player = this.room = "";
    this.over = this.from = null;
    new SheetFrame(this, () => this.close());
    this._live = null;
    this._broken = this._shown = null;
    this._tick = 0;
    for (const type of ["pointerdown", "keydown"]) this.addEventListener(type, () => this.arm(), { passive: true });
  }

  connectedCallback(): void {
    super.connectedCallback();
    // a drag on the sheet is its own, not the house's (viewer/controls.ts)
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
    clearTimeout(this.closeTimer);
    // the stream ends with the view
    this._live = null;
    this.liveOf = null;
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (!changed.has("tv")) return;
    this.since = Date.now();
    if (!this.tv.picture) this._shown = null;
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
    if (!call || this.locked || !this.tv.on) return;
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
    if (!key || !this.tv.on || !this.tv.calls[key] || this.locked) return;
    // Enter on a button that was reached with Tab presses that button
    if (key === "ok" && at.matches?.("button")) return;
    e.preventDefault();
    if (!e.repeat) void this.press(key);
    else if (REPEATS.has(key)) this.again(key);
  };

  private async onPower(): Promise<void> {
    if (this.asking) return;
    this.asking = true;
    await power(this.hass, this.tv);
    this.asking = false;
  }

  /** A mouse press moves no focus: Enter and the arrows go on meaning the TV's, not the button pressed last. */
  private readonly noFocus = (e: Event): void => {
    e.preventDefault();
  };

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
      ?disabled=${!this.tv.on}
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

  /** The main button, at the place of every other device's. */
  private powerButton() {
    if (!this.tv.power || this.locked) return nothing;
    const { on, turning } = this.tv;
    const label = this.t(isOn(this.tv) ? "tv_off" : "tv_on");
    return html`<button class="power big ${on || turning ? "" : "strong"}" aria-label=${label} aria-busy=${!!turning} @click=${() => void this.onPower()}>${icon(POWER)}${label}</button>`;
  }

  /** The picture that is on show; null: there is none, or nothing is on it. */
  private art(): string | null {
    const art = tvArt(this.tv);
    return art !== this._broken ? art : null;
  }

  /** The TV's screen: the picture, else the name of the app or what little is known. */
  private screen(art: string | null) {
    const { title, app, home, picture, shows } = this.tv;
    const here = !!art && !!this._shown;
    if (art)
      return whole({
        src: art,
        cls: "screen",
        done: (ok) => (ok ? (this._shown = art) : (this._broken = art)),
        inner: here ? (shows === "screen" && art === picture ? html`<small class="tag">${this.t("tv_screenshot")}</small>` : nothing) : html`<span class="wait">${icon(SCREEN, 40)}</span>`,
      });
    const black = !!picture && !tvArt(this.tv);
    if (title && !black) return nothing;
    return html`<div class="screen none">${icon(SCREEN, 30)}<b>${app || this.t(home ? "tv_key_home" : "state_on")}</b>${black ? html`<span>${this.t("tv_screen_black")}</span>` : nothing}</div>`;
  }

  /** What is on: the camera that sees the TV, else its own picture, then the title and how far it is. */
  private nowOn() {
    const { title, sub, app, progress, on, camera } = this.tv;
    const still = stillUrl(this.cameraState, this._tick);
    const seen =
      this._live || still
        ? whole({
            src: still,
            cls: "screen",
            live: this._live,
            inner: camera && !this.locked ? html`<button class="open" aria-label=${this.t("camera_live")} title=${this.t("camera_live")} @click=${() => openMoreInfo(this, camera)}></button>` : nothing,
          })
        : nothing;
    if (!on) return seen;
    const pos = progress ? Math.min(progress.dur, progress.pos + (progress.running ? (Date.now() - this.since) / 1000 : 0)) : 0;
    // the app stands under the name of the TV already
    const line = sub === app ? "" : sub;
    return html`${seen === nothing ? this.screen(this.art()) : seen}
      ${title || line ? html`<div class="now">${title ? html`<h3>${title}</h3>` : nothing}${line ? html`<p>${line}</p>` : nothing}</div>` : nothing}
      ${progress
        ? html`<div class="progress"><span class="bar"><i style="width:${((100 * pos) / progress.dur).toFixed(2)}%"></i></span><small>${clock(pos)} / ${clock(progress.dur)}</small></div>`
        : nothing}`;
  }

  private onSource({ entity, source }: Source): void {
    void send(this.hass, { domain: "media_player", service: "select_source", data: { entity_id: entity, source } });
  }

  private remote() {
    const { calls, volume, source, remote } = this.tv;
    const { on, away } = this.tv;
    if (this.locked || (!on && away)) return nothing;
    const level = html`<span class="level">${this.key("mute")}${volume === null ? nothing : html`<small>${volume} %</small>`}</span>`;
    const sound = calls.volume_up || calls.mute;
    const play = this.row("play", ["rewind", "previous", "play_pause", "forward", "next"]);
    // a TV that is off shows what it will have (#843)
    if (!on && !remote && !sound && play === nothing) return nothing;
    return html`<div class="remote ${on ? "" : "rests"}" role="group" aria-label=${this.t("tv_remote")} aria-describedby=${on ? nothing : "rests"}>
      ${on ? nothing : html`<p class="hint" id="rests">${this.t("tv_remote_off")}</p>`}${play}
      ${remote
        ? html`<div class="hand">
            <div class="col">${sound ? html`${this.key("volume_up")}${level}${this.key("volume_down")}` : nothing}</div>
            <div class="pad">${this.key("up")}${this.key("left")}${this.key("ok")}${this.key("right")}${this.key("down")}</div>
            <div class="col">${this.key("back")}${this.key("home")}${this.key("menu")}</div>
          </div>`
        : sound
          ? html`<div class="row sound">${this.key("volume_down")}${level}${this.key("volume_up")}</div>`
          : nothing}
      ${source
        ? html`<div class="sources" role="group" aria-label=${this.t("tv_source")}>${source.list.slice(0, 40).map((s) => html`<button class="chip" aria-pressed=${s.name === source.now} @click=${() => this.onSource(s)}>${s.name}</button>`)}</div>`
        : nothing}
    </div>`;
  }

  protected render() {
    if (!this.tv) return nothing;
    const { on, away, name, app, playing, turning } = this.tv;
    const word = this.t(turning ? TURNING[turning] : !on ? (away ? "state_unavailable" : "state_off") : playing ? "state_playing" : "state_on");
    const soft = /^de/.test(this.hass.language ?? "") ? word : word.charAt(0).toLocaleLowerCase(this.hass.language) + word.slice(1);
    // the app has its name once: here, or on the screen when that has no picture
    const large = !this.tv.camera && !this.art() && !this.tv.title;
    const see = this.nowOn();
    const line = [this.room, on && app && !turning && !large ? app : soft].filter(Boolean).join(" · ");
    return html`<section class="box" role="dialog" aria-label=${name} tabindex="-1" @mousedown=${this.noFocus} ${modalFocus()}>
      ${frameHead({ icon: icon(svg`<path d=${iconPath("media")} />`, 30), on, name, line, close: this.t("close"), onClose: () => this.close() })}
      <div class="body"><div class="lay ${see === nothing ? "" : "two"}">${see === nothing ? nothing : html`<div class="see">${see}</div>`}${this.remote()}</div></div>
      ${this.powerButton()}
      ${this.locked || !this.player ? nothing : html`<footer><button class="more" @click=${() => openMoreInfo(this, this.player)}>${this.t("ds_all")} ›</button></footer>`}
    </section>`;
  }

  static styles = [
    tokens,
    frameCss,
    wholeCss,
    css`
      :host {
        --soft: var(--sheet-key);
        --press: var(--sheet-press);
      }
      button {
        display: grid;
        place-items: center;
        min-width: 48px;
        min-height: 48px;
        padding: 0;
        border-radius: 18px;
        background: var(--soft);
        -webkit-user-select: none;
        user-select: none;
      }
      button:active {
        background: var(--press);
      }
      .body {
        flex: 0 1 auto;
        display: grid;
        gap: 14px;
        min-height: 0;
        overflow: hidden auto;
        overscroll-behavior: contain;
        margin: -4px;
        padding: 4px;
        container: sheet / inline-size;
        scrollbar-width: none;
      }
      .lay,
      .see {
        display: grid;
        gap: 14px;
        min-width: 0;
      }
      /* the picture's height comes from the width of its column */
      .see {
        container-type: inline-size;
      }
      /* a wide sheet has the remote beside the picture, so both are in sight (#843); 344 px is the arrow pad and its sides */
      @container sheet (min-width: 640px) {
        .two {
          grid-template-columns: minmax(0, 1fr) 344px;
          align-items: center;
          gap: 20px;
        }
        .two .sources {
          flex-wrap: wrap;
          margin: 0;
          padding: 3px;
        }
      }
      :host([tall]) .body {
        flex: 1;
        align-content: start;
      }
      .big {
        display: flex;
        flex: none;
        align-items: center;
        justify-content: center;
        gap: 10px;
        min-height: 60px;
        border-radius: 20px;
        font: 700 1.125rem/1.2 var(--fp3d-font);
      }
      .strong {
        background: var(--fp3d-accent);
        color: var(--fp3d-accent-text);
      }
      .strong:active {
        background: color-mix(in srgb, var(--fp3d-accent) 82%, var(--fp3d-text));
      }
      .power[aria-busy="true"] {
        animation: wait 1.2s ease-in-out infinite alternate;
      }
      @keyframes wait {
        to {
          opacity: 0.35;
        }
      }
      footer {
        flex: none;
        display: flex;
        justify-content: flex-end;
        margin-top: -6px;
      }
      .more {
        padding: 0 4px;
        background: none;
        color: var(--fp3d-muted);
        font-size: 1rem;
      }
      /* a screen stays dark in the light looks too */
      .screen {
        height: min(56.25cqi, 38vh);
        border-radius: 22px;
        background: #0a0e15;
        color: #dfe6ee;
      }
      .wait {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        opacity: 0.4;
      }
      .tag {
        position: absolute;
        inset-inline-start: 12px;
        top: 10px;
        padding: 3px 10px;
        border-radius: 999px;
        background: rgba(0, 0, 0, 0.6);
        color: #fff;
        font-weight: 600;
      }
      .none {
        display: grid;
        justify-items: center;
        align-content: center;
        gap: 4px;
        height: auto;
        min-height: 116px;
        padding: 10px 16px;
        text-align: center;
      }
      .none svg {
        opacity: 0.6;
      }
      .none b {
        font: 600 1.25rem/1.25 var(--fp3d-font);
      }
      .none span {
        color: #a9b4c2;
        font-size: 0.9375rem;
      }
      .hint {
        margin: 0;
        text-align: center;
        color: var(--fp3d-muted);
        font-size: 0.9375rem;
      }
      .rests > :not(.hint) {
        opacity: 0.42;
      }
      .rests button {
        cursor: default;
      }
      .rests button:active {
        background: var(--soft);
      }
      .rests .pad button:active,
      .rests .level button:active {
        background: none;
      }
      h3 {
        margin: 0;
        font: 600 1.125rem/1.25 var(--fp3d-font);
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
        font-size: 0.875rem;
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
        height: 6px;
        border-radius: 6px;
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
        grid-template-columns: minmax(0, 1fr);
        gap: 14px;
        min-width: 0;
      }
      .hand {
        display: flex;
        align-items: stretch;
        justify-content: space-between;
        gap: 10px;
      }
      .col {
        display: grid;
        align-content: space-between;
        justify-items: center;
        width: 60px;
      }
      .col .key {
        width: 60px;
        height: 60px;
        border-radius: 50%;
      }
      .pad {
        display: grid;
        grid-template: repeat(3, 1fr) / repeat(3, 1fr);
        grid-template-areas: ". up ." "left ok right" ". down .";
        width: min(204px, 56vw);
        aspect-ratio: 1;
        border-radius: 50%;
        background: var(--soft);
        touch-action: none;
      }
      .pad .key {
        background: none;
        border-radius: 50%;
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
        font-weight: 700;
        font-size: 1.0625rem;
      }
      .row {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(0, 1fr);
        align-items: center;
        gap: 8px;
      }
      .row .key {
        width: 100%;
        height: 56px;
      }
      .level {
        position: relative;
        display: grid;
        justify-items: center;
      }
      .col .level .key {
        background: none;
        padding-bottom: 16px;
      }
      .level small {
        position: absolute;
        bottom: 4px;
        pointer-events: none;
      }
      .sound .level .key {
        background: none;
        padding-bottom: 14px;
      }
      .mute[aria-pressed="true"] {
        color: var(--fp3d-accent);
      }
      .sources {
        display: flex;
        gap: 8px;
        overflow: auto hidden;
        scrollbar-width: none;
        margin: 0 -20px;
        padding: 3px 20px;
        touch-action: pan-x;
      }
      .chip {
        flex: none;
        max-width: 220px;
        padding: 0 16px;
        border-radius: 16px;
        font-size: 1rem;
        font-weight: 500;
      }
      .chip[aria-pressed="true"] {
        background: var(--fp3d-text);
        color: var(--fp3d-chrome-solid);
      }
      @media (max-height: 700px) {
        .pad {
          width: min(180px, 52vw);
        }
        .col .key {
          width: 52px;
          height: 52px;
        }
      }
      /* a phone on its side has room for one of them: the buttons, and the picture under them */
      @media (max-height: 480px) {
        .remote {
          order: -1;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .power[aria-busy="true"] {
          animation: none;
          opacity: 0.5;
        }
      }
    `,
  ];
}

defineElement("h3d-tv-view", Fp3dTvView);
