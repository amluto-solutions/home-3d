// A light's dimmer as one large bar (#805): the finger takes it anywhere along its length, a drag up or down still
// scrolls the sheet it stands in. A slider to a keyboard and a screen reader. It says "dim" ({ value }) when the finger
// lets go, so a room of twenty lamps gets one order, not one a pixel.

import { css, html, LitElement, nothing } from "lit";
import { defineElement } from "../define.ts";
import { tokens } from "../styles.ts";

/** A finger moves this far (px) before the bar follows it: below it is a tap, which goes to where it is. */
const SLOP = 8;
/** From here (%) the number stands in the filled part, before the handle: at its place at the end the fill's edge would cut it. */
const INSIDE = 64;

export class Fp3dDimBar extends LitElement {
  static properties = {
    value: { type: Number },
    label: {},
    about: {},
    text: {},
    disabled: { type: Boolean, reflect: true },
    _held: { state: true },
  };

  /** 0 (off) to 100. */
  declare value: number;
  declare label: string;
  /** What it dims, where the label does not say it: for screen readers. */
  declare about: string;
  /** What stands at its end instead of the number ("Off"). */
  declare text: string | null;
  declare disabled: boolean;
  /** The value under the finger. */
  private declare _held: number | null;
  private grip: { x: number; y: number; on: boolean } | null = null;

  constructor() {
    super();
    this.value = 0;
    this.label = "";
    this.about = "";
    this.text = null;
    this.disabled = false;
    this._held = null;
  }

  private at(x: number): number {
    const r = this.getBoundingClientRect();
    const share = r.width ? (x - r.left) / r.width : 0;
    return Math.min(100, Math.max(1, Math.round((getComputedStyle(this).direction === "rtl" ? 1 - share : share) * 100)));
  }

  private send(value: number): void {
    this.dispatchEvent(new CustomEvent("dim", { detail: { value }, bubbles: true, composed: true }));
  }

  private readonly down = (e: PointerEvent): void => {
    if (this.disabled || e.button !== 0) return;
    this.grip = { x: e.clientX, y: e.clientY, on: false };
  };

  private readonly move = (e: PointerEvent): void => {
    const g = this.grip;
    if (!g) return;
    if (!g.on) {
      if (Math.abs(e.clientX - g.x) < SLOP) return;
      g.on = true;
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    }
    this._held = this.at(e.clientX);
  };

  private readonly up = (e: PointerEvent): void => {
    const g = this.grip;
    this.grip = null;
    if (!g) return;
    const to = g.on ? this._held : Math.hypot(e.clientX - g.x, e.clientY - g.y) < SLOP ? this.at(e.clientX) : null;
    this._held = null;
    if (to !== null) this.send(to);
  };

  private readonly stop = (): void => {
    this.grip = null;
    this._held = null;
  };

  private readonly key = (e: KeyboardEvent): void => {
    const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 20, PageDown: -20 }[e.key];
    const to = step ? this.value + step : e.key === "Home" ? 1 : e.key === "End" ? 100 : null;
    if (to === null || this.disabled) return;
    e.preventDefault();
    this.send(Math.min(100, Math.max(1, to)));
  };

  protected render() {
    const v = this._held ?? this.value;
    const says = this._held === null && this.text ? this.text : `${v} %`;
    return html`<div
      class="bar ${this._held === null ? "" : "held"} ${v >= INSIDE ? "in" : ""}"
      role="slider"
      tabindex=${this.disabled ? nothing : 0}
      aria-label=${this.about ? `${this.about}: ${this.label}` : this.label}
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow=${v}
      aria-valuetext=${says}
      aria-disabled=${this.disabled ? "true" : "false"}
      style="--v:${v}%;--n:${v / 100}"
      @pointerdown=${this.down}
      @pointermove=${this.move}
      @pointerup=${this.up}
      @pointercancel=${this.stop}
      @keydown=${this.key}
    >
      <div class="words" aria-hidden="true"><span>${this.label}</span><b>${says}</b></div>
      ${v > 0 ? html`<div class="fill" aria-hidden="true"><div class="words"><span>${this.label}</span><b>${says}</b></div><i></i></div>` : nothing}
    </div>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        display: block;
        min-width: 0;
      }
      .bar {
        position: relative;
        height: 100%;
        min-height: 60px;
        container-type: inline-size;
        display: grid;
        border-radius: 20px;
        overflow: hidden;
        background: var(--fp3d-tile-2, var(--fp3d-panel));
        cursor: ew-resize;
        touch-action: pan-y;
        user-select: none;
        -webkit-user-select: none;
        -webkit-tap-highlight-color: transparent;
      }
      :host([disabled]) .bar {
        opacity: 0.5;
        cursor: default;
      }
      .bar:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
      .words {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 0 18px;
        font-size: 1.05rem;
        font-weight: 650;
      }
      .words span {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .words b {
        flex: none;
        font-weight: 650;
        font-variant-numeric: tabular-nums;
        transition: margin 0.25s ease-out;
      }
      /* the words twice: the ones under the fill in the fill's own colour, cut where it ends */
      .fill {
        position: absolute;
        inset: 0;
        display: grid;
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        clip-path: inset(0 calc(100% - var(--v)) 0 0);
        transition: clip-path 0.25s ease-out;
      }
      :host(:dir(rtl)) .fill {
        clip-path: inset(0 0 0 calc(100% - var(--v)));
      }
      .fill i {
        position: absolute;
        inset-block: 25%;
        inset-inline-start: calc(var(--v) - 12px);
        width: 5px;
        border-radius: 3px;
        background: currentColor;
        opacity: 0.45;
        transition: inset-inline-start 0.25s ease-out;
      }
      /* 18 px of padding, 12 px of handle, 8 px between */
      .in .words b {
        margin-inline-end: max(0px, calc(100cqi * (1 - var(--n)) + 2px));
      }
      .held .words b,
      .held .fill,
      .held .fill i {
        transition: none;
      }
      @media (prefers-reduced-motion: reduce) {
        .words b,
        .fill,
        .fill i {
          transition: none;
        }
      }
      @media (forced-colors: active) {
        .bar {
          border: 1px solid;
        }
      }
    `,
  ];
}

defineElement("fp3d-dim-bar", Fp3dDimBar);
