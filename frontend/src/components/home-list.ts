// The list of the home switcher (view-bar.ts): every home by its name, the one shown marked; a tap opens one on this screen
// only. It is there while it is open, and closes with a tap beside it, Escape and Back. A chunk of its own (load-parts.ts).

import { css, html, LitElement, nothing, unsafeCSS } from "lit";
import { BackLayers } from "../back-stack.ts";
import { defineElement } from "../define.ts";
import { keyFor } from "../key-for.ts";
import { PHONE_MEDIA } from "../phone.ts";
import { tokens } from "../styles.ts";
import { quietTaps, tapOutside } from "../tap-outside.ts";
import { ICON, icon } from "./view-icons.ts";

export class Fp3dHomeList extends LitElement {
  static properties = { homes: { attribute: false }, home: { attribute: false }, label: { attribute: false }, button: { attribute: false } };

  declare homes: { id: string; name: string }[];
  /** The home shown. */
  declare home: string | null;
  declare label: string;
  /** What opened it: a tap there closes the list by itself, and the focus goes back to it. */
  declare button: () => HTMLElement | null;
  private readonly layers = new BackLayers("bar");
  private release: (() => void) | null = null;

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener("keydown", this.onKey, true);
    this.layers.sync("homes", true, () => this.close());
    this.release = tapOutside(() => [this, this.button?.()], () => this.close());
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("keydown", this.onKey, true);
    this.layers.closeAll();
    this.release?.();
  }

  protected firstUpdated(): void {
    this.renderRoot.querySelector<HTMLElement>("[aria-current]")?.focus({ preventScroll: true });
  }

  private readonly onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !keyFor(e, ((this.getRootNode() as ShadowRoot).host?.getRootNode() as ShadowRoot | undefined)?.host ?? this)) return;
    e.stopImmediatePropagation();
    this.close();
    this.button?.()?.focus({ preventScroll: true });
  };

  /** `pick`: the home to open. */
  private close(pick: string | null = null): void {
    this.dispatchEvent(new CustomEvent("list-close", { detail: pick }));
  }

  private pick(id: string): void {
    quietTaps();
    this.close(id === this.home ? null : id);
  }

  protected render() {
    return html`<nav aria-label=${this.label}>
      ${this.homes.map((h) => html`<button aria-current=${h.id === this.home ? "true" : nothing} @click=${() => this.pick(h.id)}><span dir="auto">${h.name}</span>${h.id === this.home ? icon(ICON.check, 20) : nothing}</button>`)}
    </nav>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        position: absolute;
        z-index: 4;
        inset-inline-start: calc(var(--vb-column, 0px) + 12px);
        bottom: calc(var(--vb-h, 78px) + var(--fp3d-tt-h, 0px) + 8px);
        width: max-content;
        min-width: 220px;
        max-width: min(360px, calc(100% - 24px));
        max-height: calc(100% - var(--vb-h, 78px) - 24px - var(--fp3d-safe-t, env(safe-area-inset-top, 0px)));
        box-sizing: border-box;
        padding: 6px;
        overflow-y: auto;
        border-radius: 20px;
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
        pointer-events: auto;
      }
      nav {
        display: grid;
        gap: 4px;
      }
      button {
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 52px;
        padding: 6px 14px;
        border: 0;
        border-radius: 15px;
        background: none;
        color: inherit;
        font: inherit;
        font-weight: 650;
        text-align: start;
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      span {
        flex: 1;
        min-width: 0;
        overflow-wrap: anywhere;
      }
      svg {
        flex: none;
      }
      [aria-current] {
        background: var(--fp3d-accent);
        color: var(--fp3d-accent-text);
      }
      button:focus-visible {
        outline: 3px solid var(--fp3d-accent);
        outline-offset: -3px;
      }
      [aria-current]:focus-visible {
        outline-color: var(--fp3d-text);
      }
      @media (hover: hover) {
        button:not([aria-current]):hover {
          background: color-mix(in srgb, var(--fp3d-text) 9%, transparent);
        }
      }
      @media ${unsafeCSS(PHONE_MEDIA)} {
        :host {
          inset-inline: auto 12px;
        }
      }
    `,
  ];
}

defineElement("h3d-home-list", Fp3dHomeList);
