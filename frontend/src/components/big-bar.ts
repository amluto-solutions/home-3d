// The large control of a device's sheet (#809): a bar as big as a hand's width that a finger drags, a lamp's brightness
// or a speaker's volume lying down, a blind's shade standing up. Its text stands in it and changes colour where the
// fill passes under it. The parent hears `slide` while the finger moves and `set` when it lifts, a key or a tap
// included. <fp3d-slide-act> beside it is the bar that must be pulled to its end: a lock.

import { css, html, LitElement, nothing } from "lit";
import { defineElement } from "../define.ts";
import { tokens } from "../styles.ts";

/** The share (0-1) a finger points at. `flip`: counted from the other end (a language read from the right). */
export function shareAt(at: number, from: number, size: number, flip = false): number {
  const s = size > 0 ? Math.min(1, Math.max(0, (at - from) / size)) : 0;
  return flip ? 1 - s : s;
}

/** The value at a share of the range, on a whole step. */
export function valueAt(share: number, min: number, max: number, step: number): number {
  const v = min + share * (max - min);
  return Math.min(max, Math.max(min, Math.round(v / step) * step));
}

/** A finger moves this far (px) before the bar follows: a scroll that starts on it changes nothing. */
const SLOP = 5;
/** The chosen value stays on the bar this long while the device has not answered. */
const WAIT_MS = 8000;

export class Fp3dBigBar extends LitElement {
  static properties = {
    value: { type: Number },
    min: { type: Number },
    max: { type: Number },
    step: { type: Number },
    label: {},
    text: { attribute: false },
    shade: { type: Boolean, reflect: true },
    thin: { type: Boolean, reflect: true },
    fixed: { type: Boolean, reflect: true },
    _at: { state: true },
  };

  declare value: number;
  declare min: number;
  declare max: number;
  declare step: number;
  declare label: string;
  /** What stands in the bar at a value ("78 %", "Off"). */
  declare text: (value: number) => string;
  /** A blind: upright, 100 is open, the fill hangs from the top. */
  declare shade: boolean;
  declare thin: boolean;
  /** Only shows: a car's charge. */
  declare fixed: boolean;
  /** Where the finger is, and after it lifted until the device answers. */
  private declare _at: number | null;
  /** The width of the bar (px). */
  private wide = 380;
  private grip: { x: number; y: number; moved: boolean } | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    this.value = 0;
    this.min = 0;
    this.max = 100;
    this.step = 1;
    this.label = "";
    this.text = (v) => `${Math.round(v)} %`;
    this.shade = this.thin = this.fixed = false;
    this._at = null;
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.timer);
  }

  protected willUpdate(changed: Map<string, unknown>): void {
    // the device answered: its own value counts again
    if (changed.has("value") && !this.grip) this._at = null;
  }

  protected updated(): void {
    const w = (this.renderRoot as ParentNode).querySelector?.<HTMLElement>(".bar")?.clientWidth;
    if (w && Math.abs(w - this.wide) > 4) {
      this.wide = w;
      this.requestUpdate();
    }
  }

  private point(e: PointerEvent): number {
    const r = this.renderRoot.querySelector(".bar")!.getBoundingClientRect();
    const share = this.shade ? shareAt(e.clientY, r.top, r.height, true) : shareAt(e.clientX, r.left, r.width, getComputedStyle(this).direction === "rtl");
    return valueAt(share, this.min, this.max, this.step);
  }

  private send(type: "slide" | "set", value: number): void {
    this._at = value;
    clearTimeout(this.timer);
    if (type === "set") this.timer = setTimeout(() => (this._at = null), WAIT_MS);
    this.dispatchEvent(new CustomEvent(type, { detail: { value } }));
  }

  private down(e: PointerEvent): void {
    if (this.fixed || e.button !== 0) return;
    this.grip = { x: e.clientX, y: e.clientY, moved: false };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  }

  private move(e: PointerEvent): void {
    const g = this.grip;
    if (!g) return;
    if (!g.moved && Math.abs(this.shade ? e.clientY - g.y : e.clientX - g.x) < SLOP) return;
    g.moved = true;
    const v = this.point(e);
    if (v !== this._at) this.send("slide", v);
  }

  private up(e: PointerEvent): void {
    if (!this.grip) return;
    this.grip = null;
    this.send("set", this.point(e));
  }

  /** The page took the finger (a scroll): back to what the device says. */
  private lost(): void {
    if (!this.grip) return;
    this.grip = null;
    this._at = null;
    this.dispatchEvent(new CustomEvent("lost"));
  }

  private key(e: KeyboardEvent): void {
    if (this.fixed) return;
    const now = this._at ?? this.value;
    const big = Math.max(this.step, (this.max - this.min) / 10);
    const small = Math.max(this.step, (this.max - this.min) / 20);
    const to = { ArrowUp: now + small, ArrowRight: now + small, ArrowDown: now - small, ArrowLeft: now - small, PageUp: now + big, PageDown: now - big, Home: this.min, End: this.max }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    this.send("set", valueAt((to - this.min) / (this.max - this.min || 1), this.min, this.max, this.step));
  }

  protected render() {
    const v = this._at ?? this.value;
    const share = Math.min(1, Math.max(0, (v - this.min) / (this.max - this.min || 1)));
    const text = this.text(v);
    // the text keeps clear of the edge of the fill: inside it while there is room, else beside it (over or under it on a blind)
    const near = !this.fixed && (this.shade ? share > 0.5 : share * this.wide < text.length * (this.thin ? 11 : 17) + 60);
    const fill = `${((this.shade ? 1 - share : share) * 100).toFixed(1)}%`;
    return html`<div
      class="bar ${this.grip ? "held" : ""} ${near ? "near" : ""} ${share < 0.06 ? "low" : ""}"
      style="--fill:${fill}"
      role=${this.fixed ? "img" : "slider"}
      tabindex=${this.fixed ? nothing : "0"}
      aria-label=${this.fixed ? `${this.label} ${text}` : this.label}
      aria-orientation=${this.fixed ? nothing : this.shade ? "vertical" : "horizontal"}
      aria-valuemin=${this.fixed ? nothing : this.min}
      aria-valuemax=${this.fixed ? nothing : this.max}
      aria-valuenow=${this.fixed ? nothing : Math.round(v)}
      aria-valuetext=${this.fixed ? nothing : text}
      @pointerdown=${this.down}
      @pointermove=${this.move}
      @pointerup=${this.up}
      @pointercancel=${this.lost}
      @keydown=${this.key}
    >
      <b aria-hidden="true">${text}</b>
      <span class="fill" aria-hidden="true"><b>${text}</b></span>
      ${this.fixed ? nothing : html`<i aria-hidden="true"></i>`}
    </div>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        display: block;
      }
      .bar {
        position: relative;
        height: 96px;
        border-radius: 26px;
        overflow: hidden;
        background: var(--sheet-key, color-mix(in srgb, var(--fp3d-text) 14%, var(--fp3d-chrome-solid)));
        cursor: pointer;
        touch-action: pan-y;
        -webkit-user-select: none;
        user-select: none;
        -webkit-tap-highlight-color: transparent;
      }
      :host([thin]) .bar {
        height: 60px;
        border-radius: 20px;
      }
      :host([fixed]) .bar {
        cursor: default;
      }
      .fill {
        position: absolute;
        inset: 0;
        background: var(--fp3d-accent);
        color: var(--fp3d-accent-text);
        clip-path: inset(0 calc(100% - var(--fill)) 0 0);
        transition: clip-path 160ms ease-out;
      }
      :host(:dir(rtl)) .fill {
        clip-path: inset(0 0 0 calc(100% - var(--fill)));
      }
      :host([shade]) .fill {
        clip-path: inset(0 0 calc(100% - var(--fill)) 0) !important;
      }
      b {
        position: absolute;
        inset-block: 0;
        inset-inline-start: 22px;
        display: grid;
        align-items: center;
        font: 700 1.75rem/1 var(--fp3d-title-font);
        font-variant-numeric: tabular-nums;
      }
      .near b {
        inset-inline-start: max(32px, calc(var(--fill) + 18px));
      }
      :host([thin]) b {
        font-size: 1.125rem;
      }
      i {
        position: absolute;
        top: 18%;
        bottom: 18%;
        width: 6px;
        border-radius: 3px;
        inset-inline-start: clamp(10px, calc(var(--fill) - 16px), calc(100% - 16px));
        background: color-mix(in srgb, var(--fp3d-accent-text) 45%, transparent);
        transition: inset-inline-start 160ms ease-out;
      }
      .low i {
        background: color-mix(in srgb, var(--fp3d-text) 45%, transparent);
      }
      :host([shade]) .bar {
        height: 100%;
        min-height: 188px;
        touch-action: none;
      }
      :host([shade]) b {
        inset-inline: 0;
        justify-items: center;
        font-size: 1.375rem;
        text-align: center;
        inset-block: 0 calc(100% - var(--fill));
      }
      :host([shade]) .near b {
        inset-block: var(--fill) 0;
        inset-inline-start: 0;
      }
      :host([shade]) i {
        top: clamp(10px, calc(var(--fill) - 16px), calc(100% - 16px));
        bottom: auto;
        inset-inline: 26%;
        width: auto;
        height: 6px;
        transition: top 160ms ease-out;
      }
      .held .fill,
      .held i {
        transition: none;
      }
      .bar:focus-visible {
        outline: 3px solid var(--fp3d-text);
        outline-offset: 2px;
      }
      @media (prefers-reduced-motion: reduce) {
        .fill,
        i {
          transition: none !important;
        }
      }
    `,
  ];
}

/** Pulled this far, a lock opens. */
export const ACT_SHARE = 0.86;

export class Fp3dSlideAct extends LitElement {
  static properties = { label: {}, _x: { state: true } };

  declare label: string;
  private declare _x: number;
  private from: number | null = null;

  constructor() {
    super();
    this.label = "";
    this._x = 0;
  }

  private room(): number {
    const track = this.renderRoot.querySelector<HTMLElement>(".track")!;
    return Math.max(1, track.clientWidth - this.renderRoot.querySelector<HTMLElement>("button")!.offsetWidth - 12);
  }

  private down(e: PointerEvent): void {
    if (e.button !== 0) return;
    this.from = e.clientX;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  }

  private move(e: PointerEvent): void {
    if (this.from === null) return;
    const dir = getComputedStyle(this).direction === "rtl" ? -1 : 1;
    this._x = Math.min(this.room(), Math.max(0, (e.clientX - this.from) * dir));
  }

  private up(ok: boolean): void {
    if (this.from === null) return;
    this.from = null;
    const done = ok && this._x / this.room() >= ACT_SHARE;
    this._x = 0;
    if (done) this.dispatchEvent(new CustomEvent("act"));
  }

  protected render() {
    return html`<div class="track ${this.from !== null ? "held" : ""}" style="--x:${this._x}px">
      <span aria-hidden="true">${this.label}</span>
      <button
        aria-label=${this.label}
        @pointerdown=${this.down}
        @pointermove=${this.move}
        @pointerup=${() => this.up(true)}
        @pointercancel=${() => this.up(false)}
        @click=${(e: MouseEvent) => e.detail === 0 && this.dispatchEvent(new CustomEvent("ask"))}
      >
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" /></svg>
      </button>
    </div>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        display: block;
      }
      .track {
        position: relative;
        display: grid;
        align-items: center;
        height: 96px;
        padding: 6px;
        box-sizing: border-box;
        border-radius: 30px;
        background: var(--sheet-key, color-mix(in srgb, var(--fp3d-text) 14%, var(--fp3d-chrome-solid)));
        touch-action: pan-y;
        -webkit-user-select: none;
        user-select: none;
      }
      span {
        padding-inline: 96px 16px;
        text-align: center;
        font: 600 1.125rem/1.2 var(--fp3d-font);
      }
      button {
        position: absolute;
        inset-block: 6px;
        inset-inline-start: calc(6px + var(--x));
        display: grid;
        place-items: center;
        width: 84px;
        border: 0;
        border-radius: 24px;
        background: var(--fp3d-accent);
        color: var(--fp3d-accent-text);
        cursor: grab;
        touch-action: pan-y;
        transition: inset-inline-start 200ms ease-out;
        -webkit-tap-highlight-color: transparent;
      }
      .held button {
        transition: none;
        cursor: grabbing;
      }
      button:focus-visible {
        outline: 3px solid var(--fp3d-text);
        outline-offset: 2px;
      }
      @media (prefers-reduced-motion: reduce) {
        button {
          transition: none;
        }
      }
    `,
  ];
}

defineElement("fp3d-big-bar", Fp3dBigBar);
defineElement("fp3d-slide-act", Fp3dSlideAct);
