// Which items of an installed pack are in the library (#777): "Add all" while some are left out, and "Choose items" with
// a list to tick. Home Assistant keeps the whole pack, so nothing is fetched. On the Extensions page and in the Library's
// Browse tab. A chunk of its own (editor/lazy.ts). Fires "packs-changed" after a change, and "pack-remove" when no item is
// left: that is removing the pack, with the question the page has for it.

import { css, html, LitElement, nothing } from "lit";
import { choosePackItems, fetchItemNames } from "../api.ts";
import { askConfirm } from "../ask.ts";
import { defineElement } from "../define.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { need } from "../lazy-part.ts";
import { packErrorText } from "../pack-error.ts";
import { previewName, type PreviewItem } from "../pack-updates.ts";
import type { FurniturePack } from "../packs.ts";
import { controls, tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { loadItemTicks } from "./editor/lazy.ts";

type Change = { add?: string[]; remove?: string[]; all?: boolean };

export class PackChoice extends LitElement {
  static properties = {
    hass: { attribute: false },
    pack: { attribute: false },
    _items: { state: true },
    _picks: { state: true },
    _busy: { state: true },
    _error: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare pack: FurniturePack | undefined;
  /** Every item of the pack, while the list is open. */
  private declare _items: PreviewItem[] | null;
  private declare _picks: ReadonlySet<string>;
  private declare _busy: boolean;
  private declare _error: string | null;
  /** The ids that are in the library now. */
  private here: ReadonlySet<string> = new Set();

  constructor() {
    super();
    this._items = null;
    this._picks = new Set();
    this._busy = false;
    this._error = null;
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private async open(): Promise<void> {
    if (!this.hass || !this.pack) return;
    this._busy = true;
    this._error = null;
    try {
      const found = await fetchItemNames(this.hass, this.pack.id);
      const chosen = found?.chosen && new Set(found.chosen);
      this._items = found?.items ?? [];
      this.here = this._picks = new Set(this._items.map((i) => i.id).filter((id) => !chosen || chosen.has(id)));
    } catch (err) {
      this._error = packErrorText(this.hass, err);
    } finally {
      this._busy = false;
    }
    await this.updateComplete;
    this.renderRoot?.querySelector<HTMLElement>("[tabindex]")?.focus();
  }

  private close(): void {
    this._items = null;
    void this.updateComplete?.then(() => this.renderRoot?.querySelector<HTMLElement>(".pc-choose")?.focus());
  }

  private save(): Promise<void> | void {
    if (!this._picks.size) {
      this.dispatchEvent(new CustomEvent("pack-remove", { bubbles: true, composed: true }));
      return;
    }
    const add = [...this._picks].filter((id) => !this.here.has(id));
    const remove = [...this.here].filter((id) => !this._picks.has(id));
    if (!add.length && !remove.length) return this.close();
    return this.change({ ...(add.length ? { add } : {}), ...(remove.length ? { remove } : {}) });
  }

  /** Sends a change; placed items are taken out only after the question (the plan keeps them with their look). */
  private async change(change: Change): Promise<void> {
    if (!this.hass || !this.pack) return;
    const { hass, pack } = this;
    this._busy = true;
    this._error = null;
    try {
      try {
        await choosePackItems(hass, pack.id, change);
      } catch (err) {
        const { code, message } = (err ?? {}) as { code?: string; message?: string };
        if (code !== "removes_placed") throw err;
        if (!(await askConfirm(this.t("pi_placed", { items: this.names(message ?? "") }), { ok: this.t("pack_remove"), cancel: this.t("cancel"), danger: true }))) return;
        await choosePackItems(hass, pack.id, { ...change, confirm: true });
      }
      this.close();
      this.dispatchEvent(new CustomEvent("packs-changed", { bubbles: true, composed: true }));
    } catch (err) {
      this._error = packErrorText(hass, err);
    } finally {
      this._busy = false;
    }
  }

  /** The names of the items a refusal lists by their ids. */
  private names(ids: string): string {
    const lang = this.hass?.language ?? "en";
    return ids
      .split(", ")
      .map((id) => this._items?.find((i) => i.id === id) ?? { id, name: {} })
      .map((i) => previewName(i, lang))
      .join(", ");
  }

  protected render() {
    if (!this.pack) return nothing;
    const error = this._error ? html`<p class="pc-bad" role="alert">${this._error}</p>` : nothing;
    if (!this._items)
      return html`<div class="pc-bar">
          ${this.pack.total ? html`<button class="fp3d-btn" ?disabled=${this._busy} aria-label=${`${this.t("pi_add_all")}: ${this.pack.name}`} @click=${() => void this.change({ all: true })}>${this.t("pi_add_all")}</button>` : nothing}
          <button class="fp3d-btn pc-choose" ?disabled=${this._busy} aria-label=${`${this.t("pi_choose")}: ${this.pack.name}`} @click=${() => void this.open()}>${this.t("pi_choose")}</button>
        </div>
        ${error}`;
    need(loadItemTicks);
    return html`<div class="pc-list" role="group" tabindex="-1" aria-label=${`${this.t("pi_choose")}: ${this.pack.name}`}>
      <p class="pc-sub" role="status">${this.t("pi_some", { n: this._picks.size, total: this._items.length })}</p>
      <fp3d-item-ticks .hass=${this.hass} .items=${this._items} .picks=${this._picks} ?disabled=${this._busy} @picked=${(e: CustomEvent<{ picks: ReadonlySet<string> }>) => (this._picks = e.detail.picks)}></fp3d-item-ticks>
      ${error}
      <div class="pc-bar">
        <button class="fp3d-btn fp3d-primary" ?disabled=${this._busy} @click=${() => void this.save()}>${this.t("ie_save")}</button>
        <button class="fp3d-btn" ?disabled=${this._busy} @click=${() => this.close()}>${this.t("cancel")}</button>
      </div>
    </div>`;
  }

  static styles = [
    tokens,
    controls,
    css`
      :host {
        display: block;
      }
      p {
        margin: 4px 0;
        font-size: 12px;
      }
      .pc-list:focus {
        outline: none;
      }
      .pc-sub {
        color: var(--fp3d-muted);
      }
      .pc-bad {
        color: var(--fp3d-danger, #ff6b6b);
      }
      .pc-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin: 6px 0;
      }
      .fp3d-btn {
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
      .fp3d-primary {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        border-color: transparent;
      }
      /* on the Extensions page (#818), among its large buttons */
      :host([roomy]) .fp3d-btn {
        min-height: 48px;
        padding: 6px 18px;
        border-radius: 15px;
        font-size: 1rem;
        font-weight: 600;
      }
      :host([roomy]) .pc-bar {
        margin: 0;
      }
      @media (pointer: coarse) {
        .fp3d-btn {
          min-height: var(--fp3d-touch, 44px);
        }
      }
    `,
  ];
}

defineElement("fp3d-pack-choice", PackChoice);
