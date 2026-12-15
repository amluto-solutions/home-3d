// The list of the floating cards (#671): which ones show on this device, each with a switch, and all on or all off. The
// Cards button opens it (the panel's bar, a dashboard card's energy row); the 3D view keeps the state. Loaded on first use.

import { css, html, LitElement } from "lit";
import { defineElement } from "../define.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";

export interface CardRow {
  key: string;
  name: string;
  icon: string;
  on: boolean;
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
    return html`<div class="box" role="dialog" aria-label=${t("holos")} @keydown=${(e: KeyboardEvent) => e.key === "Escape" && (e.stopPropagation(), this.send("cards-close"))}>
      <div class="head"><b>${t("holos")}</b><button class="x" aria-label=${t("close")} title=${t("close")} @click=${() => this.send("cards-close")}>✕</button></div>
      <div class="all">
        <button ?disabled=${on === this.cards.length} @click=${() => this.send("cards-all", true)}>${t("cards_show_all")}</button>
        <button ?disabled=${!on} @click=${() => this.send("cards-all", false)}>${t("cards_hide_all")}</button>
      </div>
      <div class="list">
        ${this.cards.map(
          (c) => html`<button class="row" role="switch" aria-checked=${c.on ? "true" : "false"} @click=${() => this.send("card-toggle", { key: c.key, on: !c.on })}>
            <span class="ic" aria-hidden="true">${c.icon}</span><span class="name">${c.name}</span><i class="sw" aria-hidden="true"></i>
          </button>`,
        )}
      </div>
    </div>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        position: absolute;
        left: 50%;
        transform: translateX(-50%);
        bottom: var(--fp3d-dock-menu, calc(60px + var(--fp3d-bottom-inset, 0px)));
        width: min(320px, calc(100% - 24px));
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
      .all,
      .row {
        display: flex;
        align-items: center;
        gap: 8px;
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
      .row {
        width: 100%;
        padding: 4px 8px;
        text-align: left;
      }
      @media (hover: hover) {
        button:not(:disabled):hover {
          background: color-mix(in srgb, var(--fp3d-accent) 14%, transparent);
        }
      }
      .ic {
        width: 20px;
        text-align: center;
      }
      .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .sw {
        flex: none;
        width: 34px;
        height: 20px;
        border-radius: 10px;
        background: color-mix(in srgb, var(--fp3d-muted) 55%, transparent);
        position: relative;
        transition: background 0.15s;
      }
      .sw::after {
        content: "";
        position: absolute;
        top: 2px;
        left: 2px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #fff;
        transition: transform 0.15s;
      }
      .row[aria-checked="true"] .sw {
        background: var(--fp3d-primary);
      }
      .row[aria-checked="true"] .sw::after {
        transform: translateX(14px);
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
