// The last 24 hours of a device, in its sheet (#809): a curve for a value, a strip for something that is on or off. A
// finger or the mouse on it reads the value at that time.

import { css, html, LitElement, nothing, svg } from "lit";
import { defineElement } from "../define.ts";
import { durationText } from "../device-popup-model.ts";
import { HOURS_MS, linePath, type Hours } from "../device-sheet-model.ts";
import { formatNumber, translate } from "../i18n.ts";
import { tokens } from "../styles.ts";
import { formatTime, timeStyleOf } from "../time-text.ts";
import type { HomeAssistant } from "../types.ts";

export class Fp3dDeviceHours extends LitElement {
  static properties = { hass: { attribute: false }, hours: { attribute: false }, unit: {}, _at: { state: true } };

  declare hass: HomeAssistant;
  /** undefined: on their way; null: none. */
  declare hours: Hours | null | undefined;
  declare unit: string;
  /** Where the finger is (0-1). */
  private declare _at: number | null;

  constructor() {
    super();
    this.unit = "";
    this._at = null;
  }

  private value(v: number): string {
    return `${formatNumber(this.hass, v, Math.abs(v) >= 100 ? 0 : 1)}${this.unit === "°" ? "°" : this.unit ? ` ${this.unit}` : ""}`;
  }

  private time(share: number): string {
    return formatTime(Date.now() - (1 - share) * HOURS_MS, timeStyleOf(this.hass));
  }

  private point(e: PointerEvent): void {
    const r = (e.currentTarget as Element).getBoundingClientRect();
    this._at = r.width ? Math.min(0.999, Math.max(0, (e.clientX - r.left) / r.width)) : null;
  }

  protected render() {
    const h = this.hours;
    const t = (k: "ds_24" | "ds_none" | "ds_now" | "state_on" | "state_off") => translate(this.hass, k);
    if (h === null) return html`<p class="none">${t("ds_none")}</p>`;
    const at = this._at;
    let right = "";
    if (h?.type === "line") {
      const v = at === null ? null : h.values[Math.floor(at * h.values.length)];
      right = at === null ? (h.low === h.high ? this.value(h.low) : `${this.value(h.low)} – ${this.value(h.high)}`) : `${v === null || v === undefined ? "–" : this.value(v)} · ${this.time(at)}`;
    } else if (h) right = at === null ? translate(this.hass, "ds_on_for", { time: durationText(h.ms / 1000) }) : `${t(h.spans.some(([a, b]) => at >= a && at <= b) ? "state_on" : "state_off")} · ${this.time(at)}`;
    return html`<div class="head"><span>${t("ds_24")}</span><b>${right}</b></div>
      <div class="plot ${h?.type ?? ""}" aria-hidden="true" @pointerdown=${this.point} @pointermove=${this.point} @pointerleave=${() => (this._at = null)} @pointercancel=${() => (this._at = null)}>
        ${h?.type === "line"
          ? html`<svg viewBox="0 0 380 104" preserveAspectRatio="none">${this.curve(linePath(h, 380, 84))}</svg>`
          : h
            ? h.spans.map(([a, b]) => html`<i style="inset-inline-start:${a * 100}%;width:${Math.max(0.4, (b - a) * 100)}%"></i>`)
            : nothing}
        ${at !== null && h ? html`<u style="left:${at * 100}%"></u>` : nothing}
      </div>
      <div class="axis" aria-hidden="true"><span>${this.time(0)}</span><span>${this.time(0.5)}</span><span>${t("ds_now")}</span></div>`;
  }

  private curve(d: string) {
    if (!d) return nothing;
    // the area under the curve: each unbroken piece closed down to the foot
    const area = d
      .split(/(?=M)/)
      .map((p) => {
        const xs = [...p.matchAll(/[ML]([\d.]+) /g)].map((m) => m[1]);
        return `${p}L${xs[xs.length - 1]} 96L${xs[0]} 96Z`;
      })
      .join("");
    return svg`<g transform="translate(0 8)"><path class="area" d=${area} /><path class="line" d=${d} /></g>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        display: block;
      }
      .head {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 8px;
        color: var(--fp3d-muted);
      }
      .head b {
        color: var(--fp3d-text);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }
      .plot {
        position: relative;
        height: 104px;
        border-radius: 16px;
        overflow: hidden;
        background: color-mix(in srgb, var(--fp3d-text) 7%, var(--fp3d-chrome-solid));
        touch-action: pan-y;
      }
      .spans {
        height: 56px;
      }
      svg {
        display: block;
        width: 100%;
        height: 100%;
      }
      .line {
        fill: none;
        stroke: var(--fp3d-accent);
        stroke-width: 2.5px;
        stroke-linejoin: round;
        vector-effect: non-scaling-stroke;
      }
      .area {
        fill: color-mix(in srgb, var(--fp3d-accent) 18%, transparent);
      }
      i {
        position: absolute;
        inset-block: 0;
        background: var(--fp3d-accent);
      }
      u {
        position: absolute;
        inset-block: 0;
        width: 2px;
        margin-left: -1px;
        background: var(--fp3d-text);
      }
      .axis {
        display: flex;
        justify-content: space-between;
        margin-top: 6px;
        color: var(--fp3d-muted);
        font-size: 0.875rem;
        font-variant-numeric: tabular-nums;
      }
      .none {
        margin: 12px 0;
        color: var(--fp3d-muted);
      }
    `,
  ];
}

defineElement("fp3d-device-hours", Fp3dDeviceHours);
