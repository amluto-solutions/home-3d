// What a wall at rest shows over the house (<fp3d-rest-view>, #815): a clock that reads from across the room, the date, the
// temperature outside and at most two sentences, and the dark of the night over all of it. Nothing to press: the whole
// layer takes the touch that wakes the screen and gives it to nobody. When it rests is rest-state.ts, its words
// rest-words.ts. A chunk of its own.

import { css, html, LitElement, nothing } from "lit";
import { CLOCK_LOOK, clockParts, type ClockEnv, type ClockLook } from "../clock.ts";
import { defineElement } from "../define.ts";
import { formatNumber, translate, uiLanguage } from "../i18n.ts";
import type { NowInput } from "../now.ts";
import { nobodyHome, realPersons } from "../persons.ts";
import type { RestFacts, RestPrefs } from "../rest-state.ts";
import { clockAlone, isLate, nightLevel, restBrightness, restLines, wander, type RestLine } from "../rest-words.ts";
import { tokens } from "../styles.ts";
import { dateLanguage, uses12Hours } from "../time-format.ts";
import { hourOptions } from "../time-text.ts";
import type { HomeAssistant } from "../types.ts";
import { restKit } from "../viewer/rest-pace.ts";
import { weatherEntity } from "../weather.ts";

/** What it asks of the 3D view, each time it looks. */
export interface RestSource {
  nowInput(): NowInput | null;
  restFacts(): RestFacts;
}

/** Weather worth a word: without it one looks out of the window. */
const WEATHER_WORD = new Set(["rainy", "pouring", "lightning", "lightning-rainy", "hail", "snowy", "snowy-rainy", "fog", "exceptional"]);

export class Fp3dRestView extends LitElement {
  /** The viewer's part comes with this chunk (viewer/rest-pace.ts). */
  static readonly kit = restKit;
  static properties = {
    // the newest is kept, but only the minute and the house's changes draw
    hass: { attribute: false, hasChanged: () => false },
    source: { attribute: false, hasChanged: () => false },
    prefs: { attribute: false },
    look: { attribute: false },
    weather: { attribute: false },
    roomId: { attribute: false },
    light: { type: Boolean, reflect: true },
    contrast: { type: Boolean, reflect: true },
    leaving: { type: Boolean, reflect: true },
    /** The gesture that woke the screen is still going on. */
    guard: { type: Boolean, reflect: true },
  };
  declare hass: HomeAssistant | undefined;
  declare source: (() => RestSource | null) | null;
  declare prefs: RestPrefs | null;
  declare look: ClockLook | null;
  /** The weather entity chosen in the plan. */
  declare weather: string | null;
  /** The room this tablet hangs in, where it is known. */
  declare roomId: string | null;
  declare light: boolean;
  declare contrast: boolean;
  declare leaving: boolean;
  declare guard: boolean;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private dark = false;

  constructor() {
    super();
    this.source = this.prefs = this.look = null;
    this.weather = this.roomId = null;
    this.light = this.contrast = this.leaving = this.guard = false;
  }

  connectedCallback(): void {
    super.connectedCallback();
    for (const type of ["pointerdown", "pointerup", "pointercancel"] as const) this.addEventListener(type, this.onFinger);
    for (const type of ["click", "dblclick", "contextmenu", "wheel", "touchstart", "touchend"] as const) this.addEventListener(type, this.swallow, { passive: false });
    this.tick();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  /** The house changed: the sentences are looked up again. */
  refresh(): void {
    this.requestUpdate();
  }

  /** On the minute, every minute. */
  private tick(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.requestUpdate();
      this.tick();
    }, 60_050 - (Date.now() % 60_000));
  }

  private readonly swallow = (e: Event): void => {
    e.stopPropagation();
    if (e.cancelable) e.preventDefault();
  };

  private readonly onFinger = (e: PointerEvent): void => {
    e.stopPropagation();
    this.dispatchEvent(new CustomEvent("rest-finger", { detail: { id: e.pointerId, down: e.type === "pointerdown" } }));
  };

  private words(hass: HomeAssistant, now: NowInput | null, hour: number): RestLine[] {
    const src = this.source?.();
    if (!now || !src || !this.prefs?.words) return [];
    return restLines(now, src.restFacts(), { late: isLate(hour), nobody: nobodyHome(realPersons(hass)) }, { t: (k, v) => translate(hass, k, v) });
  }

  protected updated(): void {
    // the 3D picture behind the dark need not move
    if (this.dark !== this.wasDark) this.dispatchEvent(new CustomEvent("rest-dark", { detail: (this.wasDark = this.dark) }));
  }
  private wasDark = false;

  protected render() {
    const hass = this.hass;
    const p = this.prefs;
    if (!hass || !p) return nothing;
    const env: ClockEnv = { now: new Date(), lang: this.speech(hass), timeZone: hass.config?.time_zone, locale: hass.locale };
    const { h, m } = clockParts(env);
    const hour = h + m / 60;
    const sun = hass.states["sun.sun"]?.state;
    const night = nightLevel(sun === "above_horizon" ? true : sun === "below_horizon" ? false : null, hour);
    const bright = restBrightness(night, p.night);
    const now = this.source?.()?.nowInput() ?? null;
    const alone = (this.dark = !!now && clockAlone(p, night, now.lights, this.roomId));
    // the words stay a little brighter than the picture, or nobody could read them at night
    const ink = Math.sqrt(bright) * (alone ? 0.65 : 1);
    const lines = this.words(hass, now, hour).filter((l) => !alone || l.tone === "warn");
    // alone on the black it goes further round, or its digits would stay in the screen
    const at = wander(h * 60 + m, alone ? 60 : undefined);
    // on the pale Day look under the dark of the night the dark words would drown
    const pale = this.light && bright > 0.6 && !alone;
    return html`<div class="veil" style="opacity:${alone ? 1 : 1 - bright}"></div>
      <div class="shade" style="opacity:${alone ? 0 : 1}"></div>
      <div class="words ${pale ? "pale" : ""}" style="opacity:${ink};transform:translate(${at.x}px,${at.y}px)">
        <div class="top">
          <time>${this.time(env)}</time>
          ${alone ? nothing : html`<p class="date">${this.day(env)}${this.outside(hass)}</p>`}
        </div>
        <div class="lines">${lines.map((l) => html`<p class=${l.tone}>${l.text}</p>`)}</div>
      </div>`;
  }

  /** The language of the texts, with the profile's region where they agree ("23 December" or "December 23"). */
  private speech(hass: HomeAssistant): string {
    const ui = uiLanguage(hass).replace("_", "-");
    const own = (hass.locale?.language || hass.language || ui).replace("_", "-");
    return dateLanguage(hass, own.toLowerCase().startsWith(ui.toLowerCase()) ? own : ui) ?? ui;
  }

  /** The digits large, am or pm small beside them. */
  private time(env: ClockEnv) {
    const hours = this.look?.hours ?? CLOCK_LOOK.hours;
    const h12 = hours === "auto" ? uses12Hours(env.locale, env.lang) : hours === "12";
    const o: Intl.DateTimeFormatOptions = { hour: h12 ? "numeric" : "2-digit", minute: "2-digit", ...hourOptions(h12) };
    const parts = this.parts(env, o).map((x) => (x.type === "dayPeriod" ? { ...x, small: true } : x));
    // the space between the digits and am/pm is the small word's margin
    return parts.map((x, i) => ("small" in x ? html`<small>${x.value}</small>` : x.type === "literal" && !x.value.trim() && ("small" in (parts[i + 1] ?? {}) || "small" in (parts[i - 1] ?? {})) ? nothing : x.value));
  }

  private parts(env: ClockEnv, o: Intl.DateTimeFormatOptions): Intl.DateTimeFormatPart[] {
    try {
      return new Intl.DateTimeFormat(env.lang, env.timeZone ? { ...o, timeZone: env.timeZone } : o).formatToParts(env.now);
    } catch {
      return new Intl.DateTimeFormat(undefined, o).formatToParts(env.now);
    }
  }

  private day(env: ClockEnv): string {
    return this.parts(env, { weekday: "long", day: "numeric", month: "long" }).map((x) => x.value).join("");
  }

  private outside(hass: HomeAssistant) {
    const id = weatherEntity(hass, this.weather);
    const st = id ? hass.states[id] : undefined;
    if (!st) return nothing;
    const t = (st.attributes as Record<string, unknown>).temperature;
    const degrees = typeof t === "number" ? `${formatNumber(hass, t, 0)}°` : "";
    const word = WEATHER_WORD.has(st.state) ? ((hass as { formatEntityState?: (s: unknown) => string }).formatEntityState?.(st) ?? st.state) : "";
    const text = [degrees, word].filter(Boolean).join(" ");
    return text ? html`<span class="dot" aria-hidden="true"> · </span><span class="out">${text}</span>` : nothing;
  }

  static styles = [
    tokens,
    css`
      :host {
        position: absolute;
        inset: 0;
        z-index: 40;
        display: block;
        overflow: hidden;
        container-type: size;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        cursor: none;
        animation: rest-in 1.6s ease both;
        transition: opacity 0.4s ease-out;
        --ink: #f3ead9;
        --glow: #ffb547;
      }
      :host([contrast]) {
        --ink: #ffffff;
        --shade: 0.35;
        --glow: var(--fp3d-warm);
      }
      :host([leaving]) {
        opacity: 0;
      }
      /* the house woke the screen by itself: what it shows can be pressed at once */
      :host([leaving]:not([guard])) {
        pointer-events: none;
      }
      @keyframes rest-in {
        from {
          opacity: 0;
        }
      }
      .veil,
      .shade,
      .words {
        position: absolute;
        inset: 0;
        pointer-events: none;
      }
      .veil {
        background: #000;
        transition: opacity 4s linear;
      }
      /* the picture's own ground behind the words, soft at its edge: they read on lawn and floors too */
      .shade::before,
      .shade::after {
        content: "";
        position: absolute;
        left: 0;
        right: 0;
        background: var(--fp3d-bg);
      }
      .shade::before {
        top: 0;
        height: 42%;
        opacity: calc(0.75 * var(--shade, 1));
        -webkit-mask-image: radial-gradient(ellipse 62% 100% at 12% 0%, #000 30%, transparent 100%);
        mask-image: radial-gradient(ellipse 62% 100% at 12% 0%, #000 30%, transparent 100%);
      }
      .shade::after {
        bottom: 0;
        height: 40%;
        opacity: calc(0.72 * var(--shade, 1));
        -webkit-mask-image: radial-gradient(ellipse 78% 100% at 14% 100%, #000 35%, transparent 100%);
        mask-image: radial-gradient(ellipse 78% 100% at 14% 100%, #000 35%, transparent 100%);
      }
      .words {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        align-items: flex-start;
        gap: 4vh;
        box-sizing: border-box;
        padding: 40px 48px;
        padding: 6.2cqmin 7cqmin;
        color: var(--ink);
        text-shadow: 0 0 0.6em var(--fp3d-bg), 0 0 0.15em var(--fp3d-bg);
        transition: opacity 4s linear, transform 3s ease-in-out;
      }
      .words.pale {
        color: #22262e;
        --glow: #8a4b00;
      }
      time {
        display: block;
        margin-left: -0.05em;
        font-size: 19vh;
        font-size: max(56px, min(19cqh, 15cqw));
        font-weight: 700;
        line-height: 0.95;
        letter-spacing: -0.035em;
        white-space: nowrap;
      }
      time small {
        margin: 0 0.35em;
        font-size: 0.3em;
        font-weight: 600;
        letter-spacing: 0;
      }
      .date {
        margin: 0.5em 0 0;
        font-size: 4.4vh;
        font-size: max(1.15rem, min(4.4cqh, 3.4cqw));
        font-weight: 500;
        line-height: 1.25;
      }
      .out {
        white-space: nowrap;
      }
      .lines {
        max-width: 62%;
      }
      .lines p {
        margin: 0.28em 0 0;
        font-size: 5.4vh;
        font-size: max(1.3rem, min(5.4cqh, 3.6cqw));
        font-weight: 600;
        line-height: 1.18;
        letter-spacing: -0.01em;
        text-wrap: balance;
        overflow-wrap: anywhere;
      }
      .on {
        color: var(--glow);
      }
      .warn {
        color: var(--fp3d-danger);
      }
      /* upright: the house between the clock and the sentences, both over the whole width */
      @container (max-aspect-ratio: 1/1) {
        .shade {
          --shade: 0.3;
        }
        time {
          font-size: max(56px, min(16cqh, 24cqw));
        }
        .date {
          font-size: max(1.15rem, min(3cqh, 5cqw));
        }
        .lines {
          max-width: 100%;
        }
        .lines p {
          font-size: max(1.3rem, min(3.5cqh, 5.6cqw));
        }
      }
      @media (prefers-reduced-motion: reduce) {
        :host {
          animation-duration: 0.3s;
          transition-duration: 0.15s;
        }
        .words {
          transition: opacity 4s linear;
        }
      }
    `,
  ];
}
defineElement("fp3d-rest-view", Fp3dRestView);
