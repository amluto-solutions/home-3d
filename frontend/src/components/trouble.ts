// What the 3D view says when something is wrong (#811), a chunk of its own: it loads when it is needed first.
//   <fp3d-alert-row>    one line with the worst warning ("Water leak in the lounge"), "+2 more" and "Show"; a tap on
//                       "+2 more" lists all of them. The panel's state row says the same (alert-line.ts), then this one
//                       is not drawn. It also says that the connection is lost, with the time of the last values.
//   <fp3d-draw-failed>  the house could not be drawn: a sentence, "Try again", the programmer's line folded.

import { css, html, LitElement, nothing } from "lit";
import { defineElement } from "../define.ts";
import { alertTone, type AlertLine, type SaidAlert } from "../alert-line.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { uiIcon } from "../ui-icons.ts";

export class Fp3dAlertRow extends LitElement {
  static properties = {
    hass: { attribute: false },
    line: { attribute: false },
    lost: { attribute: false },
    may: { attribute: false },
    safety: { attribute: false },
    _open: { state: true },
    _ask: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare line: AlertLine | null;
  /** The time of the last values ("21:14") while the connection is lost. */
  declare lost: string | null;
  /** Editors: a warning can be dismissed (#138). */
  declare may: boolean;
  /** Kinds that may be dismissed for now only. */
  declare safety: ReadonlySet<string>;
  /** The list of all of them is open. */
  declare _open: boolean;
  /** The warning whose dismiss choices show. */
  declare _ask: string | null;

  constructor() {
    super();
    this.line = null;
    this.lost = null;
    this.may = false;
    this.safety = new Set();
    this._open = false;
    this._ask = null;
  }

  private send(type: "alert-show" | "alert-dismiss", detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  private row(a: SaidAlert, more: number) {
    const t = (k: I18nKey, v?: Record<string, string | number>) => translate(this.hass, k, v);
    const key = `${a.kind}:${a.entity}`;
    const ask = this.may && this._ask === key;
    const place = !!(a.floorId || a.opening || a.entity);
    return html`<div class="row ${alertTone(a.kind)}">
        <i class="dot" aria-hidden="true"></i>
        <button class="say" title=${a.detail ? `${a.text} · ${a.detail}` : a.text} @click=${() => this.send("alert-show", a)}><b>${a.text}</b>${a.detail ? html`<small>${a.detail}</small>` : nothing}</button>
        ${more ? html`<button class="more" aria-expanded="false" @click=${() => (this._open = true)}>${t("alert_more", { n: more })}</button>` : nothing}
        ${place ? html`<button class="show" @click=${() => this.send("alert-show", a)}>${t("alert_show_it")}</button>` : nothing}
        ${this.may ? html`<button class="x" title=${t("alert_dismiss")} aria-label=${t("alert_dismiss")} aria-expanded=${ask ? "true" : "false"} @click=${() => (this._ask = ask ? null : key)}>${uiIcon("x")}</button>` : nothing}
      </div>
      ${ask
        ? html`<div class="ask">
            <button @click=${() => this.dismiss(a, false)}>${t("alert_dismiss_now")}</button>
            ${this.safety.has(a.kind ?? "") ? html`<small>${t("alert_dismiss_safety")}</small>` : html`<button @click=${() => this.dismiss(a, true)}>${t("alert_dismiss_good")}</button>`}
          </div>`
        : nothing}`;
  }

  private dismiss(a: SaidAlert, good: boolean): void {
    this._ask = null;
    this.send("alert-dismiss", { alert: a, good });
  }

  protected render() {
    const line = this.line;
    const t = (k: I18nKey, v?: Record<string, string | number>) => translate(this.hass, k, v);
    if (!line && !this.lost) return nothing;
    const open = !!line && this._open && line.more > 0;
    return html`<div class="box ${line ? line.tone : "warn"}">
      ${this.lost ? html`<div class="row warn" role="status"><i class="dot" aria-hidden="true"></i><span class="say"><b>${t("no_connection")}</b><small>${t("no_connection_at", { time: this.lost })}</small></span></div>` : nothing}
      ${line
        ? html`<div role="alert">${(open ? line.all : [line.target as SaidAlert]).map((a) => this.row(a, open ? 0 : line.more))}</div>
            ${open ? html`<button class="less" @click=${() => (this._open = false)}>${t("holo_less")}</button>` : nothing}`
        : nothing}
    </div>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        position: absolute;
        /* below the rows of the panel ("‹ House" on a phone): nothing lies over the words */
        /* ... nor on the scale and the clock (view-places.ts) */
        top: calc(max(10px, var(--vb-top, 0px) + 8px) + var(--fp3d-alert-y, 0px));
        left: 50%;
        transform: translateX(-50%);
        width: min(560px, calc(100% - 24px));
        z-index: 5;
        font-size: 16px;
      }
      :host([beside]) {
        top: calc(var(--row-top) + var(--fp3d-alert-y, 0px));
        width: auto;
        max-width: 560px;
        margin: 0 auto;
        transform: none;
      }
      .box {
        --tone: var(--fp3d-danger);
        overflow: hidden;
        max-height: 60vh;
        overflow-y: auto;
        border: 1px solid var(--tone);
        border-radius: 20px;
        /* the plate is solid: a warning reads the same over a bright room and a dark garden */
        background: color-mix(in srgb, var(--tone) 20%, var(--fp3d-chrome-solid));
        color: var(--fp3d-text);
        box-shadow: var(--fp3d-shadow);
      }
      .warn {
        --tone: var(--fp3d-warm);
      }
      .danger {
        --tone: var(--fp3d-danger);
      }
      .row {
        display: flex;
        align-items: center;
        gap: 4px;
        min-height: 60px;
        padding: 6px 8px 6px 18px;
        box-sizing: border-box;
      }
      .row ~ .row {
        border-top: 1px solid color-mix(in srgb, var(--fp3d-text) 14%, transparent);
      }
      .dot {
        flex: none;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: var(--tone);
      }
      button {
        font: inherit;
        color: inherit;
        border: 0;
        background: transparent;
        cursor: pointer;
        min-height: 44px;
        border-radius: 14px;
        padding: 0 12px;
      }
      button:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -2px;
      }
      .say {
        flex: 1;
        min-width: 0;
        text-align: left;
      }
      span.say {
        padding: 0 12px;
      }
      .say b,
      .say small {
        display: block;
      }
      .say b {
        font-weight: 650;
        line-height: 1.25;
      }
      .say small {
        font-size: 0.85em;
        color: var(--fp3d-muted);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .more,
      .less {
        flex: none;
        white-space: nowrap;
        font-weight: 550;
      }
      .less {
        width: 100%;
      }
      .show {
        flex: none;
        background: var(--fp3d-text);
        color: var(--fp3d-chrome-solid);
        font-weight: 650;
        padding: 0 18px;
      }
      .x {
        flex: none;
        width: 44px;
        padding: 0;
        display: grid;
        place-items: center;
      }
      .ask {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        padding: 0 14px 12px 34px;
      }
      .ask button {
        background: color-mix(in srgb, var(--fp3d-text) 14%, transparent);
      }
      .ask small {
        flex: 1;
        color: var(--fp3d-muted);
      }
      @media (hover: hover) {
        .more:hover,
        .less:hover,
        .x:hover {
          background: color-mix(in srgb, var(--fp3d-text) 12%, transparent);
        }
      }
    `,
  ];
}

export class Fp3dDrawFailed extends LitElement {
  static properties = { hass: { attribute: false }, text: { attribute: false }, hint: { attribute: false } };

  declare hass: HomeAssistant | undefined;
  /** The error as the browser gave it, behind "Details". */
  declare text: string;
  /** A sentence that helps, in place of "Your rooms and devices still work." (the browser gives no 3D graphics). */
  declare hint: string | null;

  protected render() {
    const t = (k: I18nKey) => translate(this.hass, k);
    return html`<div class="box" role="alert">
      <svg viewBox="0 0 48 48" width="56" height="56" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M6 23 24 8l18 15M11 20v20h26V20" stroke-dasharray="5 5" /></svg>
      <h2>${t("draw_failed")}</h2>
      <p>${this.hint || t("draw_failed_lists")}</p>
      <button @click=${() => this.dispatchEvent(new CustomEvent("draw-again"))}>${t("load_retry")}</button>
      ${this.text ? html`<details><summary>${t("draw_failed_details")}</summary><code>${this.text}</code></details>` : nothing}
    </div>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        position: absolute;
        inset: 0 0 var(--fp3d-bottom-inset, 0px) 0;
        display: grid;
        place-items: safe center;
        padding: 16px;
        box-sizing: border-box;
        overflow: auto;
        /* the bar, the rooms and the lists around it stay in reach */
        pointer-events: none;
        z-index: 2;
      }
      .box {
        pointer-events: auto;
        display: grid;
        justify-items: center;
        gap: 12px;
        width: min(420px, 100%);
        text-align: center;
        font-size: 16px;
      }
      svg {
        color: var(--fp3d-muted);
      }
      h2 {
        margin: 0;
        font: 700 24px/1.2 var(--fp3d-title-font);
        text-wrap: balance;
      }
      p {
        margin: 0 0 8px;
        color: var(--fp3d-muted);
        line-height: 1.45;
      }
      button {
        font: inherit;
        font-weight: 650;
        min-height: 56px;
        padding: 0 32px;
        border: 0;
        border-radius: 18px;
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        cursor: pointer;
      }
      button:focus-visible,
      summary:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 3px;
      }
      details {
        width: 100%;
        color: var(--fp3d-muted);
        font-size: 14px;
      }
      summary {
        display: inline-flex;
        align-items: center;
        min-height: 44px;
        padding: 0 12px;
        cursor: pointer;
      }
      code {
        display: block;
        max-height: 30vh;
        overflow: auto;
        padding: 12px;
        border-radius: 12px;
        background: var(--fp3d-panel);
        color: var(--fp3d-text);
        font-size: 13px;
        text-align: left;
        overflow-wrap: anywhere;
        user-select: text;
      }
    `,
  ];
}

defineElement("fp3d-alert-row", Fp3dAlertRow);
defineElement("fp3d-draw-failed", Fp3dDrawFailed);
