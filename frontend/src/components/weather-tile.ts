// The weather tile by the clock (#333): the current temperature and a symbol of the condition from a weather entity, as
// a small button; a tap opens the page "Weather" (#846, weather-page.ts). A chunk of its own, loaded when the option is on;
// the page is another, loaded with the first tap.

import { defineElement } from "../define.ts";
import { css, html, LitElement, nothing } from "lit";
import type { ClockLook } from "../clock.ts";
import { formatNumber, translate, type I18nKey } from "../i18n.ts";
import { tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { nightAt, weatherMark } from "../weather-icon.ts";
import { openWeather } from "../weather-open.ts";

/** The reading of a weather entity: its temperature (null when it has none), unit and condition. */
export function weatherReading(hass: HomeAssistant | undefined, entity: string): { temperature: number | null; unit: string; condition: string; label: string } | null {
  const st = hass?.states[entity];
  if (!st || st.state === "unavailable" || st.state === "unknown") return null;
  const t = (st.attributes as Record<string, unknown>).temperature;
  const f = (hass as { formatEntityState?: (s: unknown) => string } | undefined)?.formatEntityState;
  return {
    temperature: typeof t === "number" ? t : null,
    unit: String((st.attributes as Record<string, unknown>).temperature_unit ?? hass?.config?.unit_system?.temperature ?? "°C"),
    condition: st.state,
    label: f ? f(st) : st.state,
  };
}

export class Fp3dWeatherTile extends LitElement {
  static properties = {
    hass: { attribute: false },
    entity: { attribute: false },
    look: { attribute: false },
    light: { type: Boolean, reflect: true },
  };
  declare hass: HomeAssistant | undefined;
  declare entity: string;
  declare look: ClockLook | null;
  /** The Day look: the tile takes the light surface with dark text, as the clock does. */
  declare light: boolean;

  constructor() {
    super();
    this.look = null;
    this.light = false;
  }

  protected render() {
    const w = weatherReading(this.hass, this.entity);
    if (!w) return nothing;
    const t = (k: string) => translate(this.hass, k as I18nKey);
    const temp = w.temperature === null ? "" : `${formatNumber(this.hass, w.temperature, 0)}${w.unit}`;
    const label = [t("wx_label"), w.label, temp].filter(Boolean).join(", ");
    return html`<button type="button" class="tile" aria-haspopup="dialog" title=${t("wx_label")} aria-label=${label} @click=${() => openWeather(this, this.entity, this.look)}>
        <span class="ico" aria-hidden="true">${weatherMark(w.condition, nightAt(this.hass))}</span>${temp ? html`<b>${temp}</b>` : nothing}
      </button>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        position: relative;
        display: block;
        pointer-events: auto;
      }
      .tile {
        display: flex;
        align-items: center;
        gap: 8px;
        height: 100%;
        box-sizing: border-box;
        padding: 8px 14px;
        border: 0;
        border-radius: 14px;
        background: var(--fp3d-chrome);
        color: var(--fp3d-text);
        font: inherit;
        cursor: pointer;
        backdrop-filter: blur(6px);
      }
      :host([light]) .tile {
        background: rgba(255, 255, 255, 0.88);
        color: #0f1c2e;
      }
      .tile:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
      .ico {
        font-size: 26px;
        line-height: 1;
      }
      b {
        font-size: 26px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
      }
    `,
  ];
}

defineElement("fp3d-weather-tile", Fp3dWeatherTile);
