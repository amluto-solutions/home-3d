// One row of places to go to: the floors, and the rooms of the chosen floor (#754). The same element on every screen. What
// does not fit scrolls sideways: the row fades out at that side and shows an arrow, the mouse wheel moves it, and the
// chosen place always comes into view. For the keyboard and a screen reader it is a toolbar: one stop of the Tab key,
// then the arrow keys, Home and End.

import { css, html, LitElement, nothing, type PropertyValues } from "lit";
import { defineElement } from "../define.ts";
import { navEdges } from "../nav-edges.ts";
import { names } from "../names-css.ts";

export interface Chip {
  id: string;
  name: string;
}

/** Where a row stands: more to its left, more to its right (in a right-to-left row it scrolls to negative values). */
export function rowSides(left: number, scrollWidth: number, clientWidth: number, rtl: boolean): { left: boolean; right: boolean } {
  const { start, end } = navEdges(Math.abs(left), scrollWidth, clientWidth);
  return rtl ? { left: end, right: start } : { left: start, right: end };
}

/** The chip the arrow keys go to from `at`; null: the key does not move. In a right-to-left row Left goes on. */
export function rowStep(key: string, at: number, count: number, rtl: boolean): number | null {
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  const step = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0;
  return step ? Math.max(0, Math.min(count - 1, at + (rtl ? -step : step))) : null;
}

export class Fp3dChipRow extends LitElement {
  static properties = { items: { attribute: false }, value: { attribute: false }, label: { attribute: false } };

  declare items: Chip[];
  /** The id of the chosen one. */
  declare value: string | null;
  declare label: string;
  private seen: ResizeObserver | null = null;
  /** The chip that holds the row's one tab stop, once the keys moved it. */
  private at = -1;

  constructor() {
    super();
    this.items = [];
    this.value = null;
    this.label = "";
  }

  connectedCallback(): void {
    super.connectedCallback();
    // a new width may cut the chosen one off (a room's panel opens beside the row)
    if (typeof ResizeObserver === "function") (this.seen = new ResizeObserver(() => this.reveal(false))).observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.seen?.disconnect();
  }

  private get row(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>(".row") ?? null;
  }

  private get rtl(): boolean {
    return getComputedStyle(this).direction === "rtl";
  }

  private readonly mark = () => {
    const row = this.row;
    if (!row) return;
    const more = rowSides(row.scrollLeft, row.scrollWidth, row.clientWidth, this.rtl);
    this.toggleAttribute("more-left", more.left);
    this.toggleAttribute("more-right", more.right);
  };

  /** Brings the chosen chip into view, with a piece of its neighbour, which says that there is more. */
  private reveal(smooth: boolean): void {
    const row = this.row;
    const on = row?.querySelector<HTMLElement>("[aria-pressed='true']");
    if (row && on && row.scrollWidth > row.clientWidth) {
      const r = row.getBoundingClientRect();
      const c = on.getBoundingClientRect();
      const by = c.left < r.left + 48 ? c.left - r.left - 48 : c.right > r.right - 48 ? c.right - r.right + 48 : 0;
      if (by) row.scrollBy?.({ left: by, behavior: smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto" });
    }
    this.mark();
  }

  protected willUpdate(changed: PropertyValues): void {
    if (changed.has("items") || changed.has("value")) this.at = -1;
  }

  protected updated(changed: PropertyValues): void {
    // laid out in the next frame anyway: no layout in the middle of the page's load
    if (changed.has("items") || changed.has("value")) requestAnimationFrame(() => this.reveal(changed.get("value") !== undefined));
  }

  private readonly onWheel = (e: WheelEvent) => {
    const row = e.currentTarget as HTMLElement;
    if (!e.deltaY || e.deltaX || row.scrollWidth <= row.clientWidth) return;
    row.scrollLeft += this.rtl ? -e.deltaY : e.deltaY;
    e.preventDefault();
  };

  private readonly onKey = (e: KeyboardEvent) => {
    const chips = [...this.renderRoot.querySelectorAll<HTMLElement>(".chip")];
    const to = rowStep(e.key, chips.indexOf(e.target as HTMLElement), chips.length, this.rtl);
    if (to === null) return;
    e.preventDefault();
    this.at = to;
    this.requestUpdate();
    chips[to]?.focus();
  };

  private slide(side: -1 | 1): void {
    this.row?.scrollBy({ left: side * this.row.clientWidth * 0.7, behavior: "smooth" });
  }

  protected render() {
    const chosen = this.items.findIndex((i) => i.id === this.value);
    const stop = this.at >= 0 ? this.at : Math.max(0, chosen);
    const arrow = (side: -1 | 1) => html`<button class="arrow ${side < 0 ? "left" : "right"}" tabindex="-1" aria-hidden="true" @click=${() => this.slide(side)}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d=${side < 0 ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} /></svg>
    </button>`;
    return html`${arrow(-1)}
      <div class="row" role="toolbar" aria-label=${this.label} @scroll=${this.mark} @wheel=${this.onWheel} @keydown=${this.onKey}>
        ${this.items.map(
          (it, i) => html`<button
            class="chip"
            tabindex=${i === stop ? "0" : "-1"}
            aria-pressed=${i === chosen}
            title=${it.name.length > 22 ? it.name : nothing}
            @click=${() => this.dispatchEvent(new CustomEvent("chip-pick", { detail: it.id }))}
          >
            <span>${it.name}</span>
          </button>`,
        )}
      </div>
      ${arrow(1)}`;
  }

  static styles = css`
    ${names}
    :host {
      position: relative;
      display: flex;
      min-width: 0;
      max-width: 100%;
    }
    .row {
      display: flex;
      justify-content: safe center;
      gap: 2px;
      flex: 1;
      min-width: 0;
      padding: 0 3px;
      overflow-x: auto;
      overscroll-behavior-x: contain;
      scrollbar-width: none;
    }
    .row::-webkit-scrollbar {
      display: none;
    }
    :host([more-left]) .row {
      mask-image: linear-gradient(90deg, transparent 22px, #000 56px);
    }
    :host([more-right]) .row {
      mask-image: linear-gradient(270deg, transparent 22px, #000 56px);
    }
    :host([more-left][more-right]) .row {
      mask-image: linear-gradient(90deg, transparent 22px, #000 56px calc(100% - 56px), transparent calc(100% - 22px));
    }
    button {
      font: inherit;
      color: inherit;
      border: 0;
      background: none;
      cursor: pointer;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
    }
    /* the whole height of the row takes the finger; the fill inside is lower */
    .chip {
      flex: none;
      display: grid;
      align-items: center;
      min-width: 44px;
      height: var(--vb-row, 44px);
      padding: 3px 0;
      color: var(--fp3d-muted);
      font-weight: 550;
    }
    .chip span {
      box-sizing: border-box;
      max-width: min(17em, 60vw);
      height: 100%;
      min-height: 0;
      padding: 0 13px;
      border-radius: 12px;
      display: block;
      line-height: calc(var(--vb-row, 44px) - 6px);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      text-align: center;
    }
    .chip[aria-pressed="true"] {
      color: var(--fp3d-text);
    }
    .chip[aria-pressed="true"] span {
      background: color-mix(in srgb, var(--fp3d-accent) 26%, transparent);
    }
    @media (hover: hover) {
      .chip:not([aria-pressed="true"]):hover {
        color: var(--fp3d-text);
      }
      .chip:not([aria-pressed="true"]):hover span {
        background: color-mix(in srgb, var(--fp3d-text) 9%, transparent);
      }
    }
    .chip:focus-visible {
      outline: none;
    }
    .chip:focus-visible span {
      outline: 2px solid var(--fp3d-accent);
      outline-offset: -2px;
    }
    .arrow {
      position: absolute;
      z-index: 1;
      top: 0;
      bottom: 0;
      width: 30px;
      padding: 0;
      display: none;
      place-items: center;
      color: var(--fp3d-text);
    }
    .arrow.left {
      left: 0;
    }
    .arrow.right {
      right: 0;
    }
    :host([more-left]) .arrow.left,
    :host([more-right]) .arrow.right {
      display: grid;
    }
  `;
}

defineElement("fp3d-chip-row", Fp3dChipRow);
