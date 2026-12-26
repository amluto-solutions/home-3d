// More packs, a page of its own over whatever is open (#818): the pack browser (pack-browser.ts) with a title, Back and ✕.
// A phone gives it the whole screen, a wider window a dialog. The panel draws it for every "open-packs" (Extensions, the
// styles dialog, the lists of styles and languages in Settings, the editor's library on a phone) and for the packs that
// left Home 3D; what is under it stays as it was, so closing it leads back to the same place. A chunk of the editor
// bundle (editor/lazy.ts). Fires "packs-close"; "packs-changed" and "view-change" come from the browser inside.

import { css, html, LitElement } from "lit";
import { defineElement } from "../define.ts";
import { modalFocus } from "../dialog-focus.ts";
import { translate } from "../i18n.ts";
import { load3d } from "../load3d.ts";
import type { PacksAsk } from "../pack-kinds.ts";
import type { FurniturePack, PackItem } from "../packs.ts";
import { controls, tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { onVeil } from "../veil.ts";
import { extIcon } from "./ext-icons.ts";
import type { PackBrowser } from "./pack-browser.ts";

const picture = async (item: PackItem, size: number): Promise<string | null> => (await load3d()).itemPicture(item, size);

export class PacksPage extends LitElement {
  static properties = {
    hass: { attribute: false },
    packs: { attribute: false },
    ask: { attribute: false },
    _inside: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare packs: FurniturePack[] | undefined;
  /** What was asked for: a kind to start with, or packs whose preview opens at once. */
  declare ask: PacksAsk | null;
  /** A pack's own page, or a preview, is open in the browser: Back leads to the list first. */
  private declare _inside: boolean;

  constructor() {
    super();
    this.ask = null;
    this._inside = false;
  }

  private close = (): void => void this.dispatchEvent(new CustomEvent("packs-close", { bubbles: true, composed: true }));

  private back = (): void => {
    if (!this.renderRoot.querySelector<PackBrowser>("fp3d-pack-browser")?.goBack()) this.close();
  };

  private readonly onKey = (e: KeyboardEvent): void => {
    // the keys of the page below (the plan's Delete and arrows, the house's Escape) stay out
    e.stopPropagation();
    if (e.key !== "Escape") return;
    e.preventDefault();
    this.back();
  };

  protected render() {
    const t = (key: "ext_more" | "back" | "close") => translate(this.hass, key);
    const ask = this.ask ?? {};
    return html`<div class="veil" @click=${(e: Event) => onVeil(e) && this.close()} @keydown=${this.onKey}>
      <div class="page ${this._inside ? "inside" : ""}" role="dialog" aria-modal="true" aria-labelledby="packs-title" tabindex="-1" ${modalFocus()}>
        <header>
          <button class="round back" aria-label=${t("back")} title=${t("back")} @click=${this.back}>${extIcon("right", 24)}</button>
          <h2 id="packs-title">${t("ext_more")}</h2>
          <button class="round x" aria-label=${t("close")} title=${t("close")} @click=${this.close}>${extIcon("x", 22)}</button>
        </header>
        <div class="body">
          <fp3d-pack-browser
            paged
            .hass=${this.hass}
            .packs=${this.packs}
            .picture=${picture}
            .want=${ask.want ?? null}
            .wantItems=${ask.items ?? null}
            .wantPacks=${ask.ids ?? null}
            .wantKind=${ask.kind ?? null}
            @browse-inside=${(e: CustomEvent<boolean>) => (this._inside = e.detail)}
            @browse-done=${this.close}
          ></fp3d-pack-browser>
        </div>
      </div>
    </div>`;
  }

  static styles = [
    tokens,
    controls,
    css`
      :host {
        position: absolute;
        inset: 0;
        z-index: 55;
        display: block;
        color: var(--fp3d-text);
      }
      .veil {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        padding: 16px;
        box-sizing: border-box;
        background: rgba(2, 6, 14, 0.55);
      }
      .page {
        display: flex;
        flex-direction: column;
        width: min(760px, 100%);
        height: min(860px, 100%);
        min-height: 0;
        box-sizing: border-box;
        overflow: hidden;
        border: 1px solid var(--fp3d-line);
        border-radius: 20px;
        background: var(--fp3d-bg);
        box-shadow: 0 18px 60px rgba(0, 0, 0, 0.45);
        outline: none;
      }
      header {
        flex: none;
        display: flex;
        align-items: center;
        gap: 4px;
        min-height: 60px;
        padding: 0 8px;
      }
      h2 {
        flex: 1;
        min-width: 0;
        margin: 0;
        padding-inline-start: 12px;
        font: 600 1.25rem/1.2 var(--fp3d-title-font, var(--fp3d-font));
        overflow-wrap: anywhere;
      }
      .round {
        flex: none;
        display: grid;
        place-items: center;
        width: 48px;
        height: 48px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: none;
        color: inherit;
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      .round svg {
        display: block;
      }
      .round:hover {
        background: color-mix(in srgb, var(--fp3d-text) 12%, transparent);
      }
      .round:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -2px;
      }
      .back svg {
        scale: -1 1;
      }
      :host(:dir(rtl)) .back svg {
        scale: 1 1;
      }
      /* in a window with room around it ✕ is the way out; Back is for the way from a pack to the list */
      .page:not(.inside) .back {
        display: none;
      }
      .inside h2 {
        padding-inline-start: 4px;
      }
      .page:not(.inside) h2 {
        padding-inline-start: 14px;
      }
      .body {
        flex: 1;
        min-height: 0;
        overflow: auto;
        overscroll-behavior: contain;
        padding: 0 16px 24px;
      }
      @media (max-width: 700px), (max-height: 500px) {
        .veil {
          padding: 0;
        }
        .page {
          width: 100%;
          height: 100%;
          border: 0;
          border-radius: 0;
          box-shadow: none;
        }
        .page:not(.inside) .back {
          display: grid;
        }
        .page:not(.inside) h2 {
          padding-inline-start: 4px;
        }
        .body {
          padding: 0 14px calc(24px + var(--fp3d-safe-b, 0px));
        }
      }
    `,
  ];
}

defineElement("fp3d-packs-page", PacksPage);
