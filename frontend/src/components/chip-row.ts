// One row of places to go to: the floors, and the rooms of the chosen floor (#754). The same element on every screen. What
// does not fit is one page further: an arrow, a swipe or the mouse wheel goes there, and the chosen place always comes
// into view. Only whole names show (#819): the row is as wide as the names that fit, and with room for fewer than two
// it is not there at all ("All rooms" beside it leads to them). For the keyboard and a screen reader it is a toolbar:
// one stop of the Tab key, then the arrow keys, Home and End.

import { css, html, LitElement, nothing, unsafeCSS, type PropertyValues } from "lit";
import { defineElement } from "../define.ts";
import { names } from "../names-css.ts";

export interface Chip {
  id: string;
  name: string;
}

const GAP = 2;
/** An arrow is a target for a finger. */
const ARROW = 44;

export interface RowWindow {
  /** The first and the last name that show. */
  from: number;
  to: number;
  width: number;
}

/** The whole names that show from `from` on, in `avail` px less the arrows that are needed; `to` < `from`: not one. */
export function rowPage(widths: readonly number[], avail: number, from: number): RowWindow {
  const last = widths.length - 1;
  const room = avail - (from > 0 ? ARROW : 0);
  let to = from - 1;
  let width = 0;
  for (let i = from, sum = 0; i <= last; i++) {
    sum += widths[i]! + (i > from ? GAP : 0);
    if (sum > room) break;
    if (sum > room - (i < last ? ARROW : 0)) continue;
    to = i;
    width = sum;
  }
  return { from, to, width };
}

/**
 * The page of names around `keep` (the chosen one, or the one the keyboard is on), near `from`, where the row stands.
 * Null: there is no room for two whole names.
 */
export function rowWindow(widths: readonly number[], avail: number, from: number, keep: number): RowWindow | null {
  const last = widths.length - 1;
  if (last < 0) return null;
  let at = Math.max(0, Math.min(last, from));
  // before the page: with its neighbour in front of it, if both fit; behind it: just so far that it shows
  if (keep >= 0 && keep < at) at = Math.max(0, keep - 1);
  while (keep > rowPage(widths, avail, at).to && at < keep) at++;
  // nothing behind it: names in front of it take the room that is left
  while (at > 0 && rowPage(widths, avail, at - 1).to === last) at--;
  const page = rowPage(widths, avail, at);
  return page.to - page.from + 1 >= Math.min(2, widths.length) ? page : null;
}

/** Where the arrow leads: the page behind this one, or the page that ends just before it. */
export function rowTurn(widths: readonly number[], avail: number, now: RowWindow, side: -1 | 1): number {
  if (side > 0) return Math.min(widths.length - 1, now.to + 1);
  let at = now.from - 1;
  while (at > 0 && rowPage(widths, avail, at - 1).to >= now.from - 1) at--;
  return Math.max(0, at);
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
  private page: RowWindow | null = null;
  private scrolled: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    this.items = [];
    this.value = null;
    this.label = "";
  }

  connectedCallback(): void {
    super.connectedCallback();
    // a new width may cut the chosen one off (a room's panel opens beside the row)
    if (typeof ResizeObserver === "function") (this.seen = new ResizeObserver(() => this.fit(this.page?.from ?? 0, this.keep, false))).observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.seen?.disconnect();
    clearTimeout(this.scrolled);
  }

  private get row(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>(".row") ?? null;
  }

  private get rtl(): boolean {
    return getComputedStyle(this).direction === "rtl";
  }

  /** What has to stay in sight. */
  private get keep(): number {
    return this.at >= 0 ? this.at : this.items.findIndex((i) => i.id === this.value);
  }

  private widths(): number[] {
    return [...this.renderRoot.querySelectorAll<HTMLElement>(".chip")].map((c) => c.offsetWidth);
  }

  /** Shows the whole names that fit, from `from` on, with `keep` among them. */
  private fit(from: number, keep: number, smooth: boolean): void {
    const row = this.row;
    const avail = this.clientWidth;
    if (!row || !avail) return;
    const page = (this.page = rowWindow(this.widths(), avail, from, keep));
    this.toggleAttribute("none", !page);
    if (!page) return;
    this.toggleAttribute("before", page.from > 0);
    this.toggleAttribute("after", page.to < this.items.length - 1);
    row.style.width = `${page.width}px`;
    const first = row.querySelectorAll<HTMLElement>(".chip")[page.from]!;
    const r = row.getBoundingClientRect();
    const c = first.getBoundingClientRect();
    const by = this.rtl ? c.right - r.right : c.left - r.left;
    if (Math.abs(by) > 1) row.scrollBy?.({ left: by, behavior: smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant" });
  }

  /** A swipe has ended: the row takes the width of the names that stand there now. */
  private readonly onScroll = () => {
    clearTimeout(this.scrolled);
    this.scrolled = setTimeout(() => {
      const row = this.row;
      if (!row || !this.page) return;
      const r = row.getBoundingClientRect();
      const off = [...row.querySelectorAll<HTMLElement>(".chip")].map((e) => Math.abs(this.rtl ? e.getBoundingClientRect().right - r.right : e.getBoundingClientRect().left - r.left));
      const from = off.indexOf(Math.min(...off));
      if (from !== this.page.from || Math.min(...off) > 1) this.fit(from, -1, false);
    }, 120);
  };

  protected willUpdate(changed: PropertyValues): void {
    if (changed.has("items") || changed.has("value")) this.at = -1;
  }

  protected updated(changed: PropertyValues): void {
    // laid out in the next frame anyway: no layout in the middle of the page's load
    if (changed.has("items") || changed.has("value")) requestAnimationFrame(() => this.fit(this.page?.from ?? 0, this.keep, changed.get("value") !== undefined));
  }

  private readonly onWheel = (e: WheelEvent) => {
    const row = e.currentTarget as HTMLElement;
    if (!e.deltaY || e.deltaX || row.scrollWidth <= row.clientWidth + 1) return;
    e.preventDefault();
    this.turn(e.deltaY < 0 ? -1 : 1);
  };

  private readonly onKey = (e: KeyboardEvent) => {
    const chips = [...this.renderRoot.querySelectorAll<HTMLElement>(".chip")];
    const to = rowStep(e.key, chips.indexOf(e.target as HTMLElement), chips.length, this.rtl);
    if (to === null) return;
    e.preventDefault();
    this.at = to;
    this.requestUpdate();
    chips[to]?.focus({ preventScroll: true });
    this.fit(this.page?.from ?? 0, to, true);
  };

  private turned = 0;
  /** One page on or back. */
  private turn(side: -1 | 1): void {
    const now = Date.now();
    // a wheel and a trackpad send many small steps
    if (!this.page || now - this.turned < 200) return;
    this.turned = now;
    this.fit(rowTurn(this.widths(), this.clientWidth, this.page, side), -1, true);
  }

  protected render() {
    const chosen = this.items.findIndex((i) => i.id === this.value);
    const stop = this.at >= 0 ? this.at : Math.max(0, chosen);
    const arrow = (side: -1 | 1) => html`<button class="arrow ${side < 0 ? "back" : "on"}" tabindex="-1" aria-hidden="true" @click=${() => this.turn(side)}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d=${side < 0 ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} /></svg>
    </button>`;
    return html`${arrow(-1)}
      <div class="row" role="toolbar" aria-label=${this.label} @scroll=${this.onScroll} @wheel=${this.onWheel} @keydown=${this.onKey}>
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
      display: flex;
      justify-content: center;
      min-width: 0;
      max-width: 100%;
    }
    :host([none]) {
      visibility: hidden;
    }
    .row {
      display: flex;
      gap: ${unsafeCSS(GAP)}px;
      flex: none;
      max-width: 100%;
      overflow-x: auto;
      overscroll-behavior-x: contain;
      scroll-snap-type: x mandatory;
      scrollbar-width: none;
    }
    .row::-webkit-scrollbar {
      display: none;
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
      scroll-snap-align: start;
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
      flex: none;
      width: ${unsafeCSS(ARROW)}px;
      padding: 0;
      border-radius: 12px;
      display: none;
      place-items: center;
      color: var(--fp3d-text);
    }
    @media (hover: hover) {
      .arrow:hover {
        background: color-mix(in srgb, var(--fp3d-text) 9%, transparent);
      }
    }
    :host(:dir(rtl)) .arrow svg {
      scale: -1 1;
    }
    :host([before]) .back,
    :host([after]) .on {
      display: grid;
    }
  `;
}

defineElement("fp3d-chip-row", Fp3dChipRow);
