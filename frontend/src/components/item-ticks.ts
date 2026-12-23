// A list of a pack's items with tick boxes (#777): which of them come into the library. In a preview it is folded away
// under a line that says what is ticked, as most packs are wanted whole. Shared by the previews (pack-adder.ts,
// pack-browser.ts, extensions.ts) and by an installed pack's own list (pack-choice.ts). A chunk of its own
// (editor/lazy.ts). Fires "picked" with the ticked ids.

import { css, html, LitElement, nothing } from "lit";
import { defineElement } from "../define.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { previewName, type PreviewItem } from "../pack-updates.ts";
import { controls, tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";

/** From this many items on there is a search field. */
const SEARCH_FROM = 13;
/** Names in the line that says what is ticked. */
const NAMES = 5;

const plain = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export class ItemTicks extends LitElement {
  static properties = {
    hass: { attribute: false },
    items: { attribute: false },
    picks: { attribute: false },
    fold: { type: Boolean },
    disabled: { type: Boolean },
    _query: { state: true },
    _open: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare items: readonly PreviewItem[];
  /** The ids that are ticked. */
  declare picks: ReadonlySet<string>;
  /** Folded away under the line that says what is ticked. */
  declare fold: boolean;
  declare disabled: boolean;
  private declare _query: string;
  private declare _open: boolean;

  constructor() {
    super();
    this.items = [];
    this.picks = new Set();
    this.fold = false;
    this.disabled = false;
    this._query = "";
    this._open = false;
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private name(item: PreviewItem): string {
    return previewName(item, this.hass?.language ?? "en");
  }

  /** The items the search leaves, by their name here, in English and by their id. */
  private shown(): readonly PreviewItem[] {
    const words = plain(this._query).split(/\s+/).filter(Boolean);
    if (!words.length) return this.items;
    return this.items.filter((i) => {
      const text = plain(`${this.name(i)} ${i.name.en ?? ""} ${i.id}`);
      return words.every((w) => text.includes(w));
    });
  }

  private set(ids: readonly string[], on: boolean): void {
    const picks = new Set(this.picks);
    for (const id of ids) {
      if (on) picks.add(id);
      else picks.delete(id);
    }
    this.picks = picks;
    this.dispatchEvent(new CustomEvent("picked", { detail: { picks }, bubbles: true, composed: true }));
  }

  protected render() {
    if (!this.fold) return this.renderList();
    const ticked = this.items.filter((i) => this.picks.has(i.id));
    const some = ticked.length > 0 && ticked.length < this.items.length;
    return html`<p class="it-sub">
        ${this.t("pi_some", { n: ticked.length, total: this.items.length })}${some ? `: ${ticked.slice(0, NAMES).map((i) => this.name(i)).join(", ")}${ticked.length > NAMES ? " …" : ""}` : ""}
      </p>
      <details @toggle=${(e: Event) => (this._open = (e.target as HTMLDetailsElement).open)}>
        <summary>${this.t("pi_choose")}</summary>
        ${this._open ? this.renderList() : nothing}
      </details>`;
  }

  private renderList() {
    const shown = this.shown();
    const ids = shown.map((i) => i.id);
    const rest = ids.some((id) => !this.picks.has(id));
    return html`<div class="it-bar">
        ${this.items.length >= SEARCH_FROM
          ? html`<input type="search" .value=${this._query} placeholder=${this.t("pi_search")} aria-label=${this.t("pi_search")} @input=${(e: Event) => (this._query = (e.target as HTMLInputElement).value)} />`
          : nothing}
        <button class="fp3d-btn" ?disabled=${this.disabled || !ids.length} @click=${() => this.set(ids, rest)}>${this.t(rest ? "pi_all" : "pi_none")}</button>
      </div>
      ${shown.length
        ? html`<ul class="it-list" aria-label=${this.t("pi_choose")}>
            ${shown.map(
              (item) => html`<li>
                <label>
                  <input type="checkbox" .checked=${this.picks.has(item.id)} ?disabled=${this.disabled} @change=${(e: Event) => this.set([item.id], (e.target as HTMLInputElement).checked)} />
                  <span>${this.name(item)}</span>
                </label>
              </li>`,
            )}
          </ul>`
        : html`<p class="it-sub" role="status">${this.t("furniture_search_none")}</p>`}`;
  }

  static styles = [
    tokens,
    controls,
    css`
      :host {
        display: block;
      }
      p {
        margin: 2px 0;
      }
      .it-sub,
      summary {
        color: var(--fp3d-muted);
        font-size: 12px;
        overflow-wrap: anywhere;
      }
      summary {
        padding: 6px 0;
        cursor: pointer;
      }
      .it-bar {
        display: flex;
        gap: 8px;
        margin: 6px 0;
      }
      .it-bar input {
        flex: 1;
        min-width: 0;
        min-height: 34px;
        padding: 0 10px;
        font: inherit;
        font-size: 13px;
        color: var(--fp3d-text);
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
      }
      .fp3d-btn {
        flex: none;
        min-height: 34px;
        padding: 0 12px;
        font: inherit;
        font-size: 13px;
        color: var(--fp3d-text);
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
        cursor: pointer;
      }
      .fp3d-btn:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .it-list {
        margin: 0;
        padding: 4px 8px;
        max-height: min(320px, 45vh);
        overflow-y: auto;
        overscroll-behavior: contain;
        list-style: none;
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
      }
      .it-list label {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 32px;
        font-size: 13px;
        cursor: pointer;
      }
      .it-list input {
        flex: none;
        width: 18px;
        height: 18px;
        margin: 0;
        accent-color: var(--fp3d-accent);
      }
      .it-list span {
        min-width: 0;
        overflow-wrap: anywhere;
      }
      @media (pointer: coarse) {
        .it-list label,
        .it-bar > * {
          min-height: var(--fp3d-touch, 44px);
          box-sizing: border-box;
        }
        summary {
          padding: 14px 0;
        }
      }
    `,
  ];
}

defineElement("fp3d-item-ticks", ItemTicks);
