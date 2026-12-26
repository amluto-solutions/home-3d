// The colour scale of the floors (#822): what the colour stands for, its range, and "Off" beside it. It is there only while
// floors have that colour (view3d.ts draws it). A tap folds it to the two ends and back (#310). A chunk of its own, loaded
// with the first coloured floor.

import { css, html, LitElement, nothing } from "lit";
import { defineElement } from "../define.ts";
import { formatNumber, translate, type I18nKey } from "../i18n.ts";
import type { HeatColorMode } from "../heat-modes.ts";
import { fromCelsius, tempUnit } from "../devices.ts";
import type { HomeAssistant } from "../types.ts";

const FOLDED = "home3d.legendMin";

export class Fp3dHeatScale extends LitElement {
  static properties = {
    hass: { attribute: false },
    mode: { attribute: false },
    stops: { attribute: false },
    unit: { attribute: false },
    gradient: { attribute: false },
    empty: { type: Boolean },
    off: { type: Boolean },
    phone: { type: Boolean },
    _min: { state: true },
  };
  declare hass: HomeAssistant | undefined;
  declare mode: HeatColorMode;
  /** The values where the colour changes, evenly spaced on the bar. */
  declare stops: readonly number[];
  declare unit: string;
  declare gradient: string;
  /** No room has such a sensor: the colour was asked for and there is none. */
  declare empty: boolean;
  /** It can be switched off here. */
  declare off: boolean;
  /** A phone: one line under the first row. */
  declare phone: boolean;
  private declare _min: boolean;

  constructor() {
    super();
    this.stops = [];
    this.unit = this.gradient = "";
    this.empty = this.off = this.phone = false;
    this._min = false;
    try {
      this._min = localStorage.getItem(FOLDED) === "1";
    } catch {
      // private mode: it opens unfolded
    }
  }

  private fold(): void {
    this._min = !this._min;
    try {
      localStorage.setItem(FOLDED, this._min ? "1" : "0");
    } catch {
      // private mode: the choice lasts for this page only
    }
  }

  protected render() {
    const hass = this.hass;
    if (!hass) return nothing;
    const t = (k: string) => translate(hass, k as I18nKey);
    const off = this.off ? html`<button type="button" class="off" title=${t("heat_stop")} aria-label=${t("heat_stop")} @click=${() => this.dispatchEvent(new CustomEvent("heat-off", { bubbles: true, composed: true }))}>${t("state_off")}</button>` : nothing;
    const name = t(`heat_${this.mode}`);
    if (this.empty) return html`<div class="plate"><span class="body none"><b>${name}</b><span>${t("heat_none_found")}</span></span>${off}</div>`;
    // temperatures are coloured in °C and shown in Home Assistant's unit
    const temp = this.mode === "temperature";
    const unit = temp ? tempUnit(hass) : this.unit;
    const min = this._min;
    const n = this.stops.length - 1;
    const say = (v: number) => (Math.abs(v) >= 1000 ? `${formatNumber(hass, v / 1000, 0)}k` : formatNumber(hass, v, Number.isInteger(v) ? 0 : 1));
    if (this.phone) {
      const [low, high] = [this.stops[0] ?? 0, this.stops[n] ?? 0].map((v) => say(temp ? fromCelsius(hass, v) : v));
      return html`<div class="plate"><span class="body slim"><b>${name}</b><span dir="ltr">${low}</span><span class="bar" style="background:${this.gradient}"></span><span dir="ltr">${high} ${unit}</span></span>${off}</div>`;
    }
    const ticks = this.stops
      .map((v, i) => ({ i, v: temp ? fromCelsius(hass, v) : v }))
      .filter(({ i }) => !min || i === 0 || i === n)
      .map(({ i, v }) => html`<span style=${`--at:${i / n}`}>${say(v)}</span>`);
    const body = html`<b>${name}<small>${unit}</small></b><span class="bar" style="background:${this.gradient}"></span><span class="range">${ticks}</span>`;
    return html`<div class="plate ${min ? "min" : ""}">
      <button type="button" class="body" aria-expanded=${min ? "false" : "true"} @click=${() => this.fold()}>${body}</button>${off}
    </div>`;
  }

  static styles = css`
      :host {
        display: block;
        pointer-events: none;
        font: 500 min(0.8125rem, 20px) / 1.25 var(--fp3d-font);
        color: var(--fp3d-text);
      }
      .plate {
        pointer-events: auto;
        display: flex;
        align-items: stretch;
        width: max-content;
        max-width: 100%;
        box-sizing: border-box;
        border-radius: 14px;
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
      }
      button {
        font: inherit;
        color: inherit;
        border: 0;
        background: none;
        cursor: pointer;
        border-radius: 14px;
      }
      button:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -2px;
      }
      .body {
        display: grid;
        align-content: center;
        gap: 4px;
        width: 16em;
        min-height: 56px;
        box-sizing: border-box;
        padding: 7px 14px;
        text-align: start;
      }
      .min .body {
        width: 10.5em;
      }
      b {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        font-weight: 650;
        white-space: nowrap;
      }
      small {
        font-size: inherit;
        font-weight: 500;
        color: var(--fp3d-muted);
      }
      .bar {
        height: 6px;
        border-radius: 3px;
      }
      /* each stop's value under its place on the bar (#623): the first and last flush with the ends */
      .range {
        position: relative;
        direction: ltr;
        height: 1.25em;
        color: var(--fp3d-muted);
        font-variant-numeric: tabular-nums;
      }
      .range > span {
        position: absolute;
        left: calc(var(--at) * 100%);
        transform: translateX(calc(var(--at) * -100%));
        white-space: nowrap;
      }
      .slim {
        display: flex;
        align-items: center;
        gap: 8px;
        width: auto;
        min-width: 0;
        min-height: 44px;
        padding-block: 4px;
        white-space: nowrap;
        color: var(--fp3d-muted);
        font-variant-numeric: tabular-nums;
      }
      .slim b {
        color: var(--fp3d-text);
      }
      .slim .bar {
        flex: 1 1 auto;
        width: 56px;
        min-width: 24px;
      }
      /* beside the floors of a small phone: the unit says what it is */
      :host([tight]) .slim b {
        display: none;
      }
      .none {
        width: auto;
        flex: 0 1 230px;
      }
      .none span {
        color: var(--fp3d-muted);
      }
      .off {
        flex: none;
        min-width: 52px;
        padding: 0 14px;
        border-inline-start: 1px solid var(--fp3d-line);
        border-start-start-radius: 0;
        border-end-start-radius: 0;
        font-weight: 650;
      }
      @media (hover: hover) {
        button:hover {
          background: color-mix(in srgb, var(--fp3d-text) 9%, transparent);
        }
      }
  `;
}

defineElement("fp3d-heat-scale", Fp3dHeatScale);
