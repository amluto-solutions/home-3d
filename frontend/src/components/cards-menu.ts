// The list of the floating cards (#671): which ones show on this device, each with a switch, and all on or all off. The
// Cards button opens it (the panel's bar, a dashboard card's energy row); the 3D view keeps the state. Loaded on first use.

import { css, html, LitElement } from "lit";
import { defineElement } from "../define.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { tokens } from "../styles.ts";
import type { CardWhen } from "../card-rests.ts";
import type { HomeAssistant } from "../types.ts";
import { cardWhenRow, menuCss } from "./menu-css.ts";

export interface CardRow {
  key: string;
  name: string;
  icon: string;
  on: boolean;
  /** Chosen for this device; null: by itself (#842). */
  when: CardWhen;
}

export class Fp3dCardsMenu extends LitElement {
  static properties = { hass: { attribute: false }, cards: { attribute: false } };

  declare hass: HomeAssistant | undefined;
  declare cards: CardRow[];

  constructor() {
    super();
    this.cards = [];
  }

  private send(type: string, detail?: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  protected firstUpdated(): void {
    this.renderRoot.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
  }

  protected render() {
    const t = (k: I18nKey) => translate(this.hass, k);
    const on = this.cards.filter((c) => c.on).length;
    return html`<div class="box" role="dialog" aria-label=${t("cards_pick")}>
      <div class="head"><b>${t("cards_pick")}</b><button class="x" aria-label=${t("close")} title=${t("close")} @click=${() => this.send("cards-close")}>✕</button></div>
      <div class="all">
        <button ?disabled=${on === this.cards.length} @click=${() => this.send("cards-all", true)}>${t("cards_show_all")}</button>
        <button ?disabled=${!on} @click=${() => this.send("cards-all", false)}>${t("cards_hide_all")}</button>
      </div>
      <p>${t("cards_when_hint")}</p>
      <div class="list">
        ${this.cards.map((c) => cardWhenRow(c, t, (when) => this.send("card-when", { key: c.key, when })))}
      </div>
    </div>`;
  }

  static styles = [
    tokens,
    menuCss,
    css`
      :host {
        position: absolute;
        left: 50%;
        transform: translateX(-50%);
        bottom: calc(60px + var(--fp3d-bottom-inset, 0px));
        width: min(380px, calc(100% - 24px));
        z-index: 6;
      }
      .box {
        box-sizing: border-box;
        max-height: min(420px, 60vh);
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px;
        border: 1px solid var(--fp3d-line);
        border-radius: 16px;
        background: var(--fp3d-chrome);
        color: var(--fp3d-text);
        box-shadow: var(--fp3d-shadow);
        font-size: 14px;
      }
      .head,
      .all {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      p {
        margin: 0;
        color: var(--fp3d-muted);
      }
      .head b {
        flex: 1;
      }
      button {
        font: inherit;
        color: inherit;
        border: 0;
        border-radius: 10px;
        background: transparent;
        cursor: pointer;
        min-height: 36px;
      }
      button:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -2px;
      }
      .x {
        width: 36px;
      }
      .all button {
        flex: 1;
        border: 1px solid var(--fp3d-line);
      }
      .all button:disabled {
        opacity: 0.45;
        cursor: default;
      }
      .list {
        overflow-y: auto;
        min-height: 0;
      }
      .list .row {
        min-height: 48px;
        padding: 2px 4px;
        font-size: 14px;
      }
      @media (hover: hover) {
        button:not(:disabled):hover {
          background: color-mix(in srgb, var(--fp3d-accent) 14%, transparent);
        }
      }
      @media (pointer: coarse) {
        button {
          min-height: 44px;
        }
        .x {
          width: 44px;
        }
      }
    `,
  ];
}

defineElement("fp3d-cards-menu", Fp3dCardsMenu);
