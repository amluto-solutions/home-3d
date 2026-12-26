// The line of the open room (#801-#803), at the foot of the 3D view and the flat plan: the room's name (it opens the
// room's menu) with an ✕ that closes the room, its scenes, and how many of its devices are quiet. Always one row: up to
// three scenes stand in it while they fit, otherwise one button opens them, on a phone as a sheet to pull down. A chunk
// of its own; the 3D view keeps the state.

import { css, html, LitElement, nothing, unsafeCSS } from "lit";
import { defineElement } from "../define.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { PULL_BAR, SheetPull } from "../sheet-pull.ts";
import { tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { uiIcon } from "../ui-icons.ts";

export interface StripScene {
  id: string;
  name: string;
}

/** The scenes that may stand in the row; with more, one button opens them all. */
export const ROW_SCENES = 3;
/** Narrower than this (px) the scenes open as a sheet over the whole width. */
const SHEET_MAX = 600;
/** Narrower than this the scenes' button gives its place to "Choose what shows" while all devices show. */
const SLIM_MAX = 400;

export class Fp3dRoomStrip extends LitElement {
  static properties = {
    hass: { attribute: false },
    room: {},
    note: {},
    choose: { type: Boolean },
    menu: { type: Boolean },
    menuOpen: { type: Boolean },
    scenes: { attribute: false },
    fired: {},
    open: { type: Boolean },
    rest: { type: Number },
    all: { type: Boolean },
    _tight: { state: true },
    _sheet: { state: true },
    _slim: { type: Boolean, reflect: true, attribute: "slim" },
  };

  declare hass: HomeAssistant | undefined;
  declare room: string;
  /** Beside its name: the temperature. */
  declare note: string;
  /** "Choose what shows" is offered while all devices show. */
  declare choose: boolean;
  /** The room has a menu to open. */
  declare menu: boolean;
  declare menuOpen: boolean;
  declare scenes: StripScene[];
  /** The scene just started. */
  declare fired: string | null;
  /** The scenes' panel is open. */
  declare open: boolean;
  /** How many devices of the room are behind the chip. */
  declare rest: number;
  /** All of them show. */
  declare all: boolean;
  private declare _tight: boolean;
  private declare _sheet: boolean;
  private declare _slim: boolean;

  private readonly puller = new SheetPull({ close: () => this.send("scenes-open", false), on: () => this._sheet });
  private sizes: ResizeObserver | null = null;
  private width = 0;

  constructor() {
    super();
    this.room = this.note = "";
    this.scenes = [];
    this.fired = null;
    this.rest = 0;
    this.menu = this.menuOpen = this.open = this.all = this.choose = false;
    this._tight = this._sheet = this._slim = false;
  }

  connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver !== "function") return;
    this.sizes = new ResizeObserver((all) => {
      // without what the clock beside it takes
      const w = Math.round(all[0]?.contentRect.width ?? 0);
      if (!w || w === this.width) return;
      this.width = w;
      this._sheet = this.offsetWidth < SHEET_MAX;
      this._slim = w < SLIM_MAX;
      // a new width: the scenes may fit again
      this._tight = false;
      this.requestUpdate();
    });
    this.sizes.observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.sizes?.disconnect();
    this.sizes = null;
  }

  private send(type: string, detail?: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  protected willUpdate(changed: Map<string, unknown>): void {
    const had = changed.get("scenes") as StripScene[] | undefined;
    if (changed.has("room") || (had && had.map((s) => s.name).join() !== this.scenes.map((s) => s.name).join())) this._tight = false;
    if (changed.has("room") || changed.has("all")) this._slim = this.width > 0 && this.width < SLIM_MAX;
  }

  protected updated(changed: Map<string, unknown>): void {
    this.puller.attach(this.renderRoot.querySelector<HTMLElement>(".panel"));
    const row = this.renderRoot.querySelector<HTMLElement>(".row");
    // the row is too narrow for the scenes: they go behind their button, in the same frame
    if (row && !this._tight && this.inRow && row.scrollWidth > row.clientWidth + 1) this._tight = true;
    // large text: less air between the buttons, too
    else if (row && !this._slim && row.scrollWidth > row.clientWidth + 1) this._slim = true;
    if (changed.has("open") && this.open) this.renderRoot.querySelector<HTMLElement>(".panel .x")?.focus({ preventScroll: true });
    // what this line opened has closed: the keyboard goes on from its button
    if (changed.get("open") && !this.open) this.focusBack(".many");
  }

  /** Puts a lost focus on a button of the line; one that is somewhere else by now stays there. */
  focusBack(button: ".many" | ".name" | ".choose"): void {
    const at = document.activeElement;
    if (!at || at === document.body) this.renderRoot.querySelector<HTMLElement>(button)?.focus({ preventScroll: true });
  }

  private get inRow(): boolean {
    return this.scenes.length > 0 && this.scenes.length <= ROW_SCENES && !this._tight;
  }

  private scene(s: StripScene, cls: string) {
    return html`<button class="${cls} ${this.fired === s.id ? "on" : ""}" title=${s.name} @click=${() => this.send("scene-run", { id: s.id })}><span>${s.name}</span></button>`;
  }

  protected render() {
    const t = (k: I18nKey, v?: Record<string, string | number>) => translate(this.hass, k, v);
    const title = html`<span class="words"><b>${this.room}</b>${this.note ? html`<small>${this.note}</small>` : nothing}</span>`;
    return html`${this.open && this.scenes.length
        ? html`<div class="beside" @click=${() => this.send("scenes-open", false)}></div>
            <div class="panel ${this._sheet ? "sheet" : ""}" role="dialog" aria-label=${t("strip_scenes")}>
              <div class="head" data-pull>
                <i class="bar" aria-hidden="true"></i>
                <b>${t("strip_scenes")}</b>
                <button class="x" aria-label=${t("close")} title=${t("close")} @click=${() => this.send("scenes-open", false)}>${uiIcon("x")}</button>
              </div>
              <div class="list">${this.scenes.map((s) => this.scene(s, "scene"))}</div>
            </div>`
        : nothing}
      <div class="row">
        <div class="room" role="group" aria-label=${this.room}>
          ${this.menu
            ? html`<button class="name" aria-expanded=${this.menuOpen ? "true" : "false"} title=${t("strip_menu", { room: this.room })} aria-label=${t("strip_menu", { room: this.room })} @click=${() => this.send("room-menu")}>${title}${uiIcon("down")}</button>`
            : html`<span class="name">${title}</span>`}
          <button class="x" aria-label=${t("strip_close", { room: this.room })} title=${t("strip_close", { room: this.room })} @click=${() => this.send("room-close")}>${uiIcon("x")}</button>
        </div>
        ${this._slim && this.choose && this.all
          ? nothing
          : this.inRow
          ? this.scenes.map((s) => this.scene(s, "chip"))
          : this.scenes.length
            ? html`<button class="chip many" aria-expanded=${this.open ? "true" : "false"} @click=${() => this.send("scenes-open", !this.open)}><span>${t("strip_scenes")}</span></button>`
            : nothing}
        ${this.rest
          ? html`<button class="chip rest" aria-pressed=${this.all ? "true" : "false"} title=${this.all ? t("panel_less") : t("pins_more", { room: this.room, n: this.rest })} aria-label=${this.all ? t("panel_less") : t("pins_more", { room: this.room, n: this.rest })} @click=${() => this.send("room-all", !this.all)}>${this.all ? `−${this.rest}` : `+${this.rest}`}</button>`
          : nothing}
        ${this.choose && this.all
          ? html`<button class="chip rest choose" title=${t("choose_title")} aria-label=${t("choose_title")} @click=${() => this.send("choose-icons")}>${uiIcon("sliders")}</button>`
          : nothing}
      </div>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        position: absolute;
        inset-inline: 0;
        bottom: calc(10px + var(--fp3d-bottom-inset, 0px));
        /* what the clock beside it needs (view-places.ts) */
        padding: 0 var(--fp3d-strip-r, 0) 0 var(--fp3d-strip-l, 0);
        z-index: 5;
        display: block;
        pointer-events: none;
        font-size: 15px;
      }
      .row {
        box-sizing: border-box;
        max-width: 100%;
        padding: 0 12px;
        display: flex;
        justify-content: safe center;
        gap: 8px;
        /* measured, never scrolled: what does not fit goes behind a button */
        overflow: hidden;
      }
      button {
        font: inherit;
        color: inherit;
        border: 0;
        background: none;
        cursor: pointer;
        padding: 0;
      }
      button:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -3px;
      }
      .room,
      .chip,
      .panel {
        pointer-events: auto;
        color: var(--fp3d-text);
        background: var(--fp3d-chrome);
        border: 1px solid var(--fp3d-line);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
      }
      .room {
        display: flex;
        flex: 0 1 auto;
        min-width: 116px;
        border-radius: 24px;
        overflow: hidden;
      }
      .name {
        flex: 0 1 auto;
        min-width: 0;
        min-height: 46px;
        display: flex;
        align-items: center;
        gap: 6px;
        padding-inline: 18px 8px;
        text-align: start;
      }
      .words {
        display: grid;
        line-height: 1.2;
      }
      .words b {
        font-weight: 650;
      }
      .words small {
        font-size: 13px;
        color: var(--fp3d-muted);
        font-variant-numeric: tabular-nums;
      }
      .name span,
      .words > *,
      .chip span,
      .scene span {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      :host([slim]) .row {
        padding: 0 8px;
        gap: 6px;
      }
      :host([slim]) .name {
        padding-inline: 14px 6px;
      }
      :host([slim]) .name svg {
        display: none;
      }
      :host([slim]) .room .x {
        width: 44px;
      }
      :host([slim]) .chip {
        padding: 0 12px;
      }
      :host([slim]) .rest {
        min-width: 48px;
        padding: 0 8px;
      }
      .name svg {
        flex: none;
        width: 18px;
        height: 18px;
        color: var(--fp3d-muted);
        transform: rotate(180deg);
        transition: transform 0.18s ease-out;
      }
      .name[aria-expanded="true"] svg {
        transform: none;
      }
      .x {
        flex: none;
        width: 48px;
        min-height: 46px;
        display: grid;
        place-items: center;
      }
      .x svg {
        width: 18px;
        height: 18px;
      }
      .room .x {
        border-inline-start: 1px solid var(--fp3d-line);
      }
      .chip {
        flex: none;
        max-width: 200px;
        min-height: 48px;
        display: flex;
        align-items: center;
        padding: 0 18px;
        border-radius: 24px;
        font-weight: 550;
      }
      .rest {
        justify-content: center;
        min-width: 56px;
        padding: 0 14px;
        font-variant-numeric: tabular-nums;
        color: var(--fp3d-muted);
      }
      .rest svg {
        width: 20px;
        height: 20px;
      }
      .rest[aria-pressed="true"],
      .on {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
      }
      .beside {
        position: fixed;
        inset: 0;
        pointer-events: auto;
      }
      .panel {
        position: absolute;
        bottom: 58px;
        left: 50%;
        transform: translateX(-50%);
        box-sizing: border-box;
        width: min(420px, calc(100% - 24px));
        max-height: min(420px, 60vh);
        display: flex;
        flex-direction: column;
        padding: 4px 12px 12px;
        border-radius: 22px;
        background: var(--fp3d-chrome-solid, var(--fp3d-chrome));
        box-shadow: var(--fp3d-shadow);
        z-index: 1;
      }
      .panel.sheet {
        bottom: -10px;
        width: 100%;
        border-radius: 22px 22px 0 0;
        border-width: 1px 0 0;
        padding-bottom: 16px;
        animation: up 0.2s ease-out;
      }
      @keyframes up {
        from {
          transform: translate(-50%, 40px);
          opacity: 0;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .panel.sheet {
          animation: none;
        }
      }
      .head {
        position: relative;
        flex: none;
        display: flex;
        align-items: center;
        padding-inline-start: 8px;
        touch-action: none;
      }
      .head b {
        flex: 1;
        font-size: 17px;
      }
      .bar {
        display: none;
        position: absolute;
        top: 5px;
        left: calc(50% - 20px);
        ${unsafeCSS(PULL_BAR)}
      }
      .sheet .bar {
        display: block;
      }
      .sheet .head {
        padding-top: 10px;
      }
      .list {
        min-height: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
        gap: 8px;
      }
      .scene {
        min-width: 0;
        min-height: 52px;
        padding: 6px 14px;
        border-radius: 14px;
        border: 1px solid var(--fp3d-line);
        text-align: start;
        display: flex;
        align-items: center;
        font-weight: 550;
      }
      .scene span {
        white-space: normal;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }
      @media (hover: hover) {
        .x:hover,
        .name:is(button):hover {
          background: color-mix(in srgb, var(--fp3d-accent) 14%, transparent);
        }
        :is(.chip, .scene):not(.on, [aria-pressed="true"]):hover {
          border-color: var(--fp3d-accent);
        }
      }
    `,
  ];
}

defineElement("fp3d-room-strip", Fp3dRoomStrip);
