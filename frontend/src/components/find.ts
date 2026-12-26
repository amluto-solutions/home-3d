// "Find an object" (#305): the search field of a card and its results, in the view's bottom corner (the panel's view bar has
// its own search, view-more.ts). A chunk of its own (load-parts.ts): it loads the first time the search opens.

import { defineElement } from "../define.ts";
import { css, html, LitElement, nothing } from "lit";
import { translate } from "../i18n.ts";
import type { SearchItem } from "../search.ts";
import "./search-results.ts";
import type { Fp3dResults } from "./search-results.ts";
import type { Building } from "../model.ts";
import type { HomeAssistant } from "../types.ts";
import { names } from "../names-css.ts";

export class Fp3dFind extends LitElement {
  static properties = {
    hass: { attribute: false },
    building: { attribute: false },
    plain: { attribute: false },
    _q: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare building: Building | undefined;
  /** Only looking: the results have no switches. */
  declare plain: boolean;
  declare _q: string;

  constructor() {
    super();
    this.plain = false;
    this._q = "";
  }

  protected firstUpdated(): void {
    this.renderRoot.querySelector<HTMLInputElement>("input")?.focus();
  }

  private close(): void {
    this.dispatchEvent(new CustomEvent("find-close", { bubbles: true, composed: true }));
  }

  private pick(item: SearchItem): void {
    this.dispatchEvent(new CustomEvent("find-pick", { detail: item, bubbles: true, composed: true }));
  }

  protected render() {
    const hass = this.hass;
    const b = this.building;
    if (!hass || !b) return nothing;
    return html`<input
        type="search"
        aria-label=${translate(hass, "find")}
        placeholder=${translate(hass, "find_placeholder")}
        .value=${this._q}
        @input=${(e: Event) => (this._q = (e.target as HTMLInputElement).value)}
        @keydown=${(e: KeyboardEvent) => {
          if (e.key === "Escape") this.close();
          else this.renderRoot.querySelector<Fp3dResults>("fp3d-results")?.key(e);
        }}
      />
      <button class="close" aria-label=${translate(hass, "close")} @click=${() => this.close()}>✕</button>
      <div class="list" ?hidden=${!this._q.trim()}>
        <fp3d-results
          .hass=${hass}
          .building=${b}
          .q=${this._q}
          .plain=${this.plain}
          @answer-room=${(e: CustomEvent<{ floorId: string; roomId: string }>) => this.pick({ kind: "room", name: "", where: "", floorId: e.detail.floorId, roomId: e.detail.roomId, entity: null, icon: null, x: 0, z: 0, y: 0 })}
          @answer-item=${(e: CustomEvent<SearchItem>) => this.pick(e.detail)}
        ></fp3d-results>
      </div>`;
  }

  static styles = css`
    ${names}
    :host {
      display: flex;
      flex-direction: column-reverse;
      gap: 6px;
      z-index: 3;
      position: absolute;
      left: 12px;
      bottom: calc(10px + var(--fp3d-bottom-inset, 0px));
      width: min(420px, calc(100% - 24px));
    }
    input {
      box-sizing: border-box;
      width: 100%;
      height: 42px;
      padding: 0 42px 0 14px;
      border: 1px solid var(--fp3d-line);
      border-radius: 14px;
      background: var(--fp3d-chrome);
      color: var(--fp3d-text);
      font: inherit;
      font-size: 15px;
      box-shadow: var(--fp3d-shadow);
      backdrop-filter: blur(8px);
    }
    /* one cross: the field's own clear button goes (#259, V08) */
    input::-webkit-search-cancel-button {
      -webkit-appearance: none;
      appearance: none;
      display: none;
    }
    .close {
      position: absolute;
      right: 6px;
      bottom: 6px;
      width: 30px;
      height: 30px;
      border: 0;
      border-radius: 10px;
      background: none;
      color: var(--fp3d-muted);
      cursor: pointer;
    }
    .list {
      max-height: min(60vh, 520px);
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: 8px;
      border-radius: 20px;
      background: var(--fp3d-chrome-solid, var(--fp3d-chrome));
      box-shadow: var(--fp3d-shadow);
    }
    .list[hidden] {
      display: none;
    }
    @media (pointer: coarse) {
      input {
        height: 44px;
      }
      .close {
        width: 44px;
        height: 44px;
        right: 0;
        bottom: 0;
      }
    }
  `;
}

defineElement("fp3d-find", Fp3dFind);
