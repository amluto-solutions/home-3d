// A light's dimmer as one large bar (#805): the finger takes it anywhere along its length, a drag up or down still
// scrolls the sheet it stands in. A slider to a keyboard and a screen reader. It says "dim" ({ value }) when the finger
// lets go, so a room of twenty lamps gets one order, not one a pixel. As a tile (a lamp of its own) a tap switches the lamp
// ("flip") and only a drag along it dims.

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
    tile: { type: Boolean, reflect: true },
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
  /** A lamp's tile: its name over its state; a tap is a switch. */
  declare tile: boolean;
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
    this.tile = false;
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

  private flip(): void {
    this.dispatchEvent(new CustomEvent("flip", { bubbles: true, composed: true }));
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
    const tap = !g.on && Math.hypot(e.clientX - g.x, e.clientY - g.y) < SLOP;
    const to = g.on ? this._held : tap && !this.tile ? this.at(e.clientX) : null;
    this._held = null;
    if (tap && this.tile) this.flip();
    if (to !== null) this.send(to);
  };

  private readonly stop = (): void => {
    this.grip = null;
    this._held = null;
  };

  private readonly key = (e: KeyboardEvent): void => {
    if (this.tile && !this.disabled && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      if (!e.repeat) this.flip();
      return;
    }
    const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 20, PageDown: -20 }[e.key];
    const to = step ? this.value + step : e.key === "Home" ? 1 : e.key === "End" ? 100 : null;
    if (to === null || this.disabled) return;
    e.preventDefault();
    this.send(Math.min(100, Math.max(1, to)));
  };

  protected render() {
    const v = this._held ?? this.value;
    const says = this._held === null && this.text ? this.text : `${v} %`;
    // the handle: before the end, or in the free room between the words, which cuts it off (#885)
    const inside = v >= INSIDE;
    const words = html`<span>${this.label}</span><u>${inside ? nothing : html`<i></i>`}</u><b>${says}</b>`;
    return html`<div
      class="bar ${this._held === null ? "" : "held"} ${inside ? "in" : ""}"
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
      <div class="words" aria-hidden="true">${words}</div>
      ${v > 0 ? html`<div class="fill" aria-hidden="true"><div class="words">${words}</div>${inside ? html`<i></i>` : nothing}</div>` : nothing}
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
      :host([tile]) .bar {
        min-height: inherit;
        border-radius: inherit;
        cursor: pointer;
      }
      :host([tile]) .words {
        flex-direction: column;
        align-items: flex-start;
        justify-content: center;
        gap: 2px;
        padding: 10px 16px;
        font-size: inherit;
      }
      :host([tile]) .words > * {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      :host([tile]) .words b {
        flex: 0 1 auto;
        margin: 0;
        font-weight: 400;
      }
      /* a tile's words stand over each other: no room between them */
      :host([tile]) .words u {
        display: none;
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
        min-width: 0;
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
      /* all that the words leave free, and no more: a long name has none. Not the parent of what is placed in it */
      .words u {
        flex: 1;
        align-self: stretch;
        margin-inline: -6px;
        clip-path: inset(0);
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
      .bar > .words i {
        display: none;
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

defineElement("h3d-dim-bar", Fp3dDimBar);
