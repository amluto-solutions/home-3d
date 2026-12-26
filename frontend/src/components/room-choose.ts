// "Choose what shows" (#802): the devices of the open room, each with Auto, Always or Never for its icon. Kept in the
// plan (the icon setting of the item or device), so it holds for everybody. A sheet on a phone, a box in the middle on a
// wide screen. A chunk of its own; the 3D view hands it the rows and saves what is chosen.

import { css, html, LitElement, unsafeCSS } from "lit";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import { defineElement } from "../define.ts";
import { translate } from "../i18n.ts";
import type { MarkerShow } from "../model.ts";
import { PULL_BAR, SheetPull } from "../sheet-pull.ts";
import { tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { uiIcon } from "../ui-icons.ts";

export interface ChooseRow {
  /** The symbol's id in the 3D view. */
  id: string;
  name: string;
  /** What it says now, e.g. "Off". */
  text: string;
  /** Symbol (SVG markup from the icon set). */
  icon: string;
  show: MarkerShow | null;
}

const CHOICES = [
  [null, "choose_auto"],
  ["always", "choose_always"],
  ["never", "choose_never"],
] as const;

export class Fp3dRoomChoose extends LitElement {
  static properties = { hass: { attribute: false }, room: {}, rows: { attribute: false } };
  declare hass: HomeAssistant | undefined;
  declare room: string;
  declare rows: ChooseRow[];

  private readonly puller = new SheetPull({ close: () => this.close(), veil: () => this.renderRoot.querySelector<HTMLElement>(".veil") });

  constructor() {
    super();
    this.room = "";
    this.rows = [];
  }

  private close(): void {
    this.dispatchEvent(new CustomEvent("choose-close"));
  }

  protected firstUpdated(): void {
    this.puller.attach(this.renderRoot.querySelector<HTMLElement>(".sheet"));
    this.renderRoot.querySelector<HTMLElement>(".x")?.focus({ preventScroll: true });
  }

  /** The arrow keys move the choice, as in any group of radio buttons. */
  private key(e: KeyboardEvent, row: ChooseRow): void {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const at = CHOICES.findIndex(([v]) => v === (row.show === "no_power" ? null : row.show));
    const to = (at + step + CHOICES.length) % CHOICES.length;
    this.pick(row, CHOICES[to]![0]);
    (e.currentTarget as HTMLElement).querySelectorAll("button")[to]?.focus();
  }

  private pick(row: ChooseRow, show: "always" | "never" | null): void {
    // "Without watts" is an automatic one too: it stays as it is
    if (show === row.show || (show === null && row.show === "no_power")) return;
    this.dispatchEvent(new CustomEvent("choose", { detail: { id: row.id, show } }));
  }

  protected render() {
    const t = (k: Parameters<typeof translate>[1], v?: Record<string, string>) => translate(this.hass, k, v);
    return html`<div class="veil" @click=${() => this.close()}></div>
      <div class="sheet" role="dialog" aria-label=${t("choose_title")}>
        <div class="head" data-pull>
          <i aria-hidden="true"></i>
          <div><h2>${t("choose_title")}</h2><p>${t("choose_hint")}</p></div>
          <button class="x" aria-label=${t("close")} title=${t("close")} @click=${() => this.close()}>${uiIcon("x")}</button>
        </div>
        <ul>
          ${this.rows.map((r) => {
            const now = r.show === "no_power" ? null : r.show;
            return html`<li>
              <span class="icon" aria-hidden="true">${unsafeHTML(r.icon)}</span>
              <span class="name"><b>${r.name}</b><small>${r.text}</small></span>
              <span class="seg" role="radiogroup" aria-label=${r.name} @keydown=${(e: KeyboardEvent) => this.key(e, r)}>
                ${CHOICES.map(([v, k]) => html`<button role="radio" aria-checked=${now === v ? "true" : "false"} tabindex=${now === v ? 0 : -1} @click=${() => this.pick(r, v)}>${t(k)}</button>`)}
              </span>
            </li>`;
          })}
        </ul>
      </div>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        position: absolute;
        inset: 0 0 var(--fp3d-bottom-inset, 0px);
        z-index: 30;
        display: grid;
        grid-template: 100% / 100%;
        place-items: center;
        container-type: size;
        color: var(--fp3d-text);
        font-size: 15px;
      }
      button {
        font: inherit;
        color: inherit;
        border: 0;
        background: none;
        padding: 0;
        cursor: pointer;
      }
      button:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -2px;
      }
      .veil {
        position: absolute;
        inset: 0;
        background: rgba(0, 0, 0, 0.45);
      }
      .sheet {
        position: relative;
        box-sizing: border-box;
        width: min(560px, 100% - 32px);
        max-height: min(720px, 100% - 48px);
        display: flex;
        flex-direction: column;
        border-radius: 22px;
        background: var(--fp3d-chrome-solid, var(--fp3d-chrome));
        border: 1px solid var(--fp3d-line);
        box-shadow: var(--fp3d-shadow);
      }
      .head {
        position: relative;
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding: 16px 12px 12px 20px;
        touch-action: none;
      }
      .head > div {
        flex: 1;
        min-width: 0;
      }
      .head i {
        display: none;
        position: absolute;
        top: 6px;
        left: calc(50% - 20px);
        ${unsafeCSS(PULL_BAR)}
      }
      h2 {
        margin: 0;
        font: 700 20px var(--fp3d-title-font);
      }
      p {
        margin: 2px 0 0;
        color: var(--fp3d-muted);
        font-size: 14px;
      }
      .x {
        flex: none;
        width: 48px;
        height: 48px;
        display: grid;
        place-items: center;
        border-radius: 50%;
      }
      .x svg {
        width: 20px;
        height: 20px;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0 14px 14px 20px;
        overflow-y: auto;
        overscroll-behavior: contain;
        min-height: 0;
      }
      li {
        display: flex;
        /* with large text the choice goes below the name */
        flex-wrap: wrap;
        justify-content: flex-end;
        align-items: center;
        gap: 12px;
        padding: 8px 0;
        border-top: 1px solid var(--fp3d-line);
      }
      .icon {
        flex: none;
        display: grid;
        width: 22px;
        color: var(--fp3d-muted);
      }
      .name {
        flex: 1 1 6.5em;
        min-width: 0;
        display: grid;
      }
      .name > * {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      b {
        font-weight: 600;
      }
      /* two lines: names that begin alike ("Hall ceiling 1") differ at their end */
      .name b {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        white-space: normal;
        overflow-wrap: anywhere;
        line-height: 1.25;
      }
      small {
        font-size: 13px;
        color: var(--fp3d-muted);
      }
      .seg {
        flex: none;
        display: flex;
        border: 1px solid var(--fp3d-line);
        border-radius: 14px;
        overflow: hidden;
      }
      .seg button {
        min-width: 54px;
        min-height: 44px;
        padding: 0 9px;
        font-size: 14px;
      }
      .seg [aria-checked="true"] {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        font-weight: 650;
      }
      @container (max-width: 600px) {
        .sheet {
          align-self: end;
          width: 100%;
          max-height: calc(100% - 60px);
          border-radius: 22px 22px 0 0;
          border-width: 1px 0 0;
          padding-bottom: env(safe-area-inset-bottom, 0px);
          animation: up 0.2s ease-out;
        }
        .head {
          padding-top: 20px;
        }
        .head i {
          display: block;
        }
      }
      @media (hover: hover) {
        .x:hover,
        .seg [aria-checked="false"]:hover {
          background: color-mix(in srgb, var(--fp3d-accent) 14%, transparent);
        }
      }
      @keyframes up {
        from {
          transform: translateY(40px);
          opacity: 0;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .sheet {
          animation: none;
        }
      }
    `,
  ];
}

defineElement("fp3d-room-choose", Fp3dRoomChoose);
