// The controls of the panel's 3D view (#754), in one place at its foot. Always there: the floors, and with a floor chosen
// its rooms, each as one row (chip-row.ts), so any floor and any room is one tap away and never moves. Under them a wide
// screen has one line that says how the house is, with its power, the search and the microphone; a phone has a few large
// buttons for the thumb. Everything else is in the panel "More" that the line and the button open (view-more.ts, a chunk
// of its own). The element shows and asks (event bar-do); the panel does it.

import { css, html, LitElement, nothing, unsafeCSS, type PropertyValues, type TemplateResult } from "lit";
import { BackLayers } from "../back-stack.ts";
import { defineElement } from "../define.ts";
import { translate, uiLanguage, type I18nKey } from "../i18n.ts";
import { need } from "../lazy-part.ts";
import { keyFor } from "../key-for.ts";
import { loadViewMore } from "../load-parts.ts";
import type { Building } from "../model.ts";
import { nowAct, nowLabels, nowWords } from "../now-words.ts";
import { nowItems, nowStops, nowSummary, type NowAction, type NowInput, type NowStop, type NowTarget } from "../now.ts";
import { PHONE_MEDIA, SHORT_MEDIA } from "../phone.ts";
import { controls, tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import "./chip-row.ts";
import type { NowMode } from "./now-list.ts";
import { barRows, HOUSE, type BarPlace } from "../room-groups.ts";
import { ICON, icon, valueIcon } from "./view-icons.ts";

/** What the bar reads of the 3D view each time it draws. */
export interface BarInfo {
  energy: { cls: string; label: string; value: string }[];
  walk: boolean;
  walking: boolean;
  mic: boolean;
  views: { id: string; name: string }[];
  canSave: boolean;
  stats: string;
  central: boolean;
  centralOpen: boolean;
}

export interface BarView {
  barInfo(): BarInfo;
  nowInput(): NowInput | null;
  showNow(target: NowTarget): void;
  quietCards(on: boolean): void;
}

/** What the panel knows and the bar shows. */
export interface BarContext extends BarPlace {
  cameras: boolean;
  camerasOn: boolean;
  cards: { total: number; hidden: number; open: boolean };
  plan2d: boolean;
  timeTravel: boolean;
  look: string;
  canEdit: boolean;
  share: boolean;
  /** A locked wall tablet: no editor, no settings, no time travel. */
  tablet: boolean;
  /** Home Assistant's own menu is out of sight: "More" offers it. */
  haMenu: boolean;
  /** Messages the person put away. */
  notices: number;
  solo: boolean;
  /** The home's name, for someone without the home switcher. */
  homeName: string;
}

/** What is open over the view: the panel, the search (a phone), the list, the blinds, or the house check. */
export type BarSheet = "more" | "find" | "now" | "covers" | "check" | null;

export class Fp3dViewBar extends LitElement {
  static properties = {
    hass: { attribute: false },
    building: { attribute: false },
    ctx: { attribute: false },
    view: { attribute: false },
    sheet: { reflect: true },
    _phone: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare building: Building | null;
  declare ctx: BarContext;
  /** A getter: the view comes and goes with the host's rendering. */
  declare view: () => BarView | null;
  declare sheet: BarSheet;
  private declare _phone: boolean;
  private query: MediaQueryList | null = null;
  private opener: HTMLElement | null = null;
  /** Opened with a key: the field takes the focus on a touch screen too. */
  private typing = false;
  /** The house check's stops as they were when it began: what is switched off on the way must not reorder them. */
  private stops: NowStop[] = [];
  private readonly backLayers = new BackLayers("bar");

  constructor() {
    super();
    this.building = null;
    this.view = () => null;
    this.sheet = null;
    this._phone = false;
  }

  private readonly onPhone = () => (this._phone = !!this.query?.matches);

  connectedCallback(): void {
    super.connectedCallback();
    this.query = typeof matchMedia === "function" ? matchMedia(PHONE_MEDIA) : null;
    this.query?.addEventListener?.("change", this.onPhone);
    this.onPhone();
    window.addEventListener("pointerdown", this.onOutside, true);
    window.addEventListener("keydown", this.onKey, true);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.query?.removeEventListener?.("change", this.onPhone);
    window.removeEventListener("pointerdown", this.onOutside, true);
    window.removeEventListener("keydown", this.onKey, true);
    this.backLayers.closeAll();
    if (this.sheet === "check") this.view()?.quietCards(false);
    this.sheet = null;
  }

  /** A tap beside the sheet closes it; the house check stays, as one looks at the house meanwhile. */
  private readonly onOutside = (e: Event) => {
    if (this.sheet && this.sheet !== "check" && !e.composedPath().includes(this)) this.open(null);
  };

  /** Escape closes the sheet first; "/" opens the search, as on many pages. */
  private readonly onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" && this.sheet) {
      if (!keyFor(e, (this.getRootNode() as ShadowRoot).host ?? this)) return;
      e.stopImmediatePropagation();
      if (!e.repeat) this.open(null, true);
    } else if (e.key === "/" && !this.sheet && !e.composedPath().some((n) => (n as Element).ariaModal === "true") && !(e.composedPath()[0] as HTMLElement).matches?.("input,textarea,select,[contenteditable]")) {
      e.preventDefault();
      this.typing = true;
      this.open(this._phone ? "find" : "more");
    }
  };

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private do(what: string, value: string | null = null): void {
    this.dispatchEvent(new CustomEvent("bar-do", { detail: { what, value }, bubbles: true, composed: true }));
  }

  /** Opens a sheet, another one, or closes it (null); `refocus`: back to the button it came from. */
  open(sheet: BarSheet, refocus = false): void {
    const was = this.sheet;
    if (sheet === was) return;
    if (sheet && !was) this.opener = (this.shadowRoot?.activeElement as HTMLElement | null) ?? null;
    if (sheet === "check") {
      const input = this.view()?.nowInput();
      this.stops = input && this.hass ? nowStops(input, nowWords(this.hass, input.away)) : [];
    }
    if ((sheet === "check") !== (was === "check")) this.view()?.quietCards(sheet === "check");
    // the check went from room to room: back to the house as it was
    if (was === "check") this.do("floor", this.ctx.floorId);
    this.sheet = sheet;
    this.dispatchEvent(new CustomEvent("bar-sheet", { detail: sheet, bubbles: true, composed: true }));
    if (!sheet && refocus) void this.updateComplete.then(() => this.opener?.focus());
  }

  /** The focus on what opens the panel "More". */
  focusMain(): void {
    this.renderRoot.querySelector<HTMLElement>(".say, .slot[data-id='more']")?.focus();
  }

  /** What of the bar lies over the house: the line or the buttons, the floors, the rooms. */
  plates(): Element[] {
    return [...this.renderRoot.querySelectorAll(".rows .plate, .line, .dock, .ask")];
  }

  /** Closes what is open; false: nothing was. */
  close(): boolean {
    if (!this.sheet) return false;
    this.open(null, true);
    return true;
  }

  protected willUpdate(): void {
    // the browser breaks long words by the rules of the language shown
    const lang = uiLanguage(this.hass);
    if (this.lang !== lang) this.lang = lang;
  }

  protected updated(changed: PropertyValues): void {
    if (changed.has("sheet")) {
      const sheet = this.sheet;
      this.backLayers.sync("sheet", !!sheet, () => this.open(null), sheet ? () => this.open(sheet) : undefined);
      if (!sheet) this.typing = false;
    }
  }

  /** One sentence for the whole house, with its urgency (0 fine, 1 look, 2 alarm). */
  private state(): { text: string; level: number } {
    const input = this.view()?.nowInput() ?? null;
    if (!this.hass || !input) return { text: this.t("now_title"), level: 0 };
    return nowSummary(nowItems(input, nowWords(this.hass, input.away)));
  }

  private rows() {
    const c = this.ctx;
    const r = barRows(c, this.t("all_floors"));
    const row = (items: typeof r.rooms, value: string | null, label: string, pick: (id: string) => void) =>
      html`<fp3d-chip-row class="plate" .items=${items} .value=${value} .label=${label} @chip-pick=${(e: CustomEvent<string>) => pick(e.detail)}></fp3d-chip-row>`;
    const go = (what: string, value: string | null) => {
      this.open(null);
      this.do(what, value);
    };
    // time travel has no line and no buttons: the way to More stands beside the floors
    const more = c.timeTravel ? html`<button class="ghost plate" aria-haspopup="dialog" aria-expanded=${this.sheet === "more"} aria-label=${this.t("nav_more")} title=${this.t("nav_more")} @click=${() => this.open(this.sheet ? null : "more")}>${icon(ICON.more)}</button>` : nothing;
    return html`<nav class="rows" aria-label=${this.t("floors")}>
      ${r.rooms.length ? row(r.rooms, r.room, this.t("rooms"), (id) => (id === HOUSE ? go("floor", null) : go("room", `${c.groups.find((g) => g.rooms.some((x) => x.id === id))?.id}|${id}`))) : nothing}
      ${r.floors.length || c.timeTravel ? html`<div class="floors">${r.floors.length ? row(r.floors, c.floorId ?? HOUSE, this.t("floors"), (id) => go("floor", id || null)) : nothing}${more}</div>` : nothing}
    </nav>`;
  }

  /** A wide screen: the state of the house, its power, the search and the microphone. */
  private line(info: BarInfo | undefined) {
    const s = this.state();
    const values = (info?.energy ?? []).filter((i) => i.cls !== "grid" && i.cls !== "export" && i.cls !== "cost" && i.cls !== "tariff").slice(0, 3);
    return html`<div class="line plate">
      <button
        class="say"
        aria-haspopup="dialog"
        aria-expanded=${!!this.sheet}
        aria-label=${`${s.text}. ${this.t("find")}, ${this.t("nav_more")}`}
        @pointerenter=${() => need(loadViewMore)}
        @click=${() => this.open(this.sheet ? null : "more")}
      >
        <i class="dot l${s.level}"></i>
        <span class="text">${s.text}</span>
        <span class="vals">${values.map((i) => html`<span class="val ${i.cls}" title=${i.label}>${icon(valueIcon(i.cls), 16)}${i.cls === "battery" ? i.value.split(" · ").at(-1) : i.value}</span>`)}</span>
        ${this.ctx.notices ? html`<i class="count">${this.ctx.notices}</i>` : nothing} ${icon(ICON.search, 20)} ${icon(ICON.more, 20)}
      </button>
      ${this.cardsButton()}
      ${info?.mic ? html`<button class="ghost" aria-label=${this.t("voice_button")} title=${this.t("voice_button")} @click=${() => this.do("mic")}>${icon(ICON.mic)}</button>` : nothing}
    </div>`;
  }

  /** Every card in the house away with one press, and back with the next (#759); on a phone it stands under the clock (view3d.ts). */
  private cardsButton() {
    const { total, hidden } = this.ctx.cards;
    if (!total || this.ctx.plan2d) return nothing;
    const on = hidden < total;
    return html`<button class="ghost flip" aria-pressed=${on} aria-label=${this.t("cards_btn")} title=${`${this.t("cards_btn")}: ${this.t(on ? "cards_hide_all" : "cards_show_all")}`} @click=${() => this.do("cards-all", on ? "0" : "1")}>${icon(on ? ICON.card : ICON.cardOff)}</button>`;
  }

  /** A phone: a few buttons at the thumb, each a sign over a word. */
  private dock(info: BarInfo | undefined) {
    const c = this.ctx;
    const level = this.state().level;
    const toggle = (s: BarSheet) => () => this.open(this.sheet === s ? null : s);
    const slot = (id: string, sign: TemplateResult, label: string, on: boolean, go: () => void, mark: unknown = nothing) =>
      html`<button class="slot" data-id=${id} aria-haspopup="dialog" aria-expanded=${on} @click=${go}>${icon(sign)}<span>${label}</span>${mark}</button>`;
    const go = (what: string) => () => {
      this.open(null);
      this.do(what);
    };
    return html`<div class="dock" role="group" aria-label=${this.t("nav_more")}>
      ${slot("find", ICON.search, this.t("find"), this.sheet === "find", toggle("find"))}
      ${c.cameras ? slot("cameras", ICON.camera, this.t("cameras_short"), c.camerasOn, go("cameras")) : nothing}
      ${info?.central ? slot("central", ICON.star, this.t("central_favorites"), info.centralOpen, go("central")) : nothing}
      ${slot("more", ICON.more, this.t("nav_more"), !!this.sheet && this.sheet !== "find", () => (this.sheet && this.sheet !== "find" ? this.open(null) : this.open("more")), level || c.notices ? html`<i class="dot l${level || 1}"></i>` : nothing)}
    </div>`;
  }

  protected render() {
    if (!this.hass || !this.ctx) return nothing;
    const info = this.view()?.barInfo();
    // walking has its own controls; nothing else asks for a finger then
    if (info?.walking) return nothing;
    if (this.sheet === "check") {
      need(loadViewMore);
      return html`<fp3d-now-list
        class="check"
        mode="check"
        .stops=${this.stops}
        .labels=${nowLabels(this.hass)}
        @now-mode=${(e: CustomEvent<NowMode>) => this.open(e.detail === "page" ? "now" : null)}
        @now-go=${(e: CustomEvent<NowTarget>) => this.view()?.showNow(e.detail)}
        @now-act=${(e: CustomEvent<NowAction>) => nowAct(this.hass, e.detail)}
      ></fp3d-now-list>`;
    }
    return html`${this.sheet && this._phone ? html`<div class="veil" @click=${() => this.open(null)}></div>` : nothing}
      ${this._phone && !this.sheet && !this.ctx.floorId && !this.ctx.roomId && !this.ctx.timeTravel && this.state().level ? html`<button class="ask" @click=${() => this.open("now")}><i class="dot l${this.state().level}"></i><span class="text">${this.state().text}</span></button>` : nothing}
      <div class="foot">${this.rows()} ${this.ctx.timeTravel ? nothing : this._phone ? this.dock(info) : this.line(info)}</div>
      ${this.sheet
        ? (need(loadViewMore),
          html`<fp3d-view-more
            class="sheet ${this.sheet} ${this._phone ? "phone" : ""}"
            .hass=${this.hass}
            .building=${this.building}
            .ctx=${this.ctx}
            .info=${info ?? null}
            .state=${this.state()}
            .input=${this.view()?.nowInput() ?? null}
            .sheet=${this.sheet}
            .phone=${this._phone}
            .typing=${this.typing}
            @more-sheet=${(e: CustomEvent<BarSheet>) => this.open(e.detail, !e.detail)}
            @more-go=${(e: CustomEvent<NowTarget>) => (this.open(null), this.view()?.showNow(e.detail))}
            ><slot name="home" slot="home"></slot
          ></fp3d-view-more>`)
        : nothing}`;
  }

  static styles = [
    tokens,
    controls,
    css`
      /* the heights (--vb-…) are the panel's: what floats over the house keeps clear of the bar with the same numbers */
      :host {
        position: absolute;
        inset: 0;
        z-index: 5;
        pointer-events: none;
        font-size: 14px;
        --plate: color-mix(in srgb, var(--fp3d-chrome-solid) 90%, transparent);
        --hover: color-mix(in srgb, var(--fp3d-text) 9%, transparent);
      }
      button {
        font: inherit;
        color: inherit;
        border: 0;
        background: none;
        cursor: pointer;
        pointer-events: auto;
        padding: 0;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      button:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -2px;
      }
      svg {
        flex: none;
        display: block;
      }
      .plate {
        border-radius: 17px;
        background: var(--plate);
        box-shadow: var(--fp3d-shadow);
        pointer-events: auto;
      }
      .foot,
      .check {
        position: absolute;
        left: 50%;
        bottom: calc(var(--vb-foot, 14px) + var(--fp3d-tt-h, 0px));
        transform: translateX(-50%);
        width: calc(100% - 24px);
      }
      .foot,
      .rows {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--vb-gap, 6px);
      }
      .rows {
        max-width: min(900px, 100%);
      }
      .floors {
        display: flex;
        gap: var(--vb-gap, 6px);
        max-width: 100%;
      }
      .check {
        max-width: 520px;
        pointer-events: auto;
      }
      .line {
        width: min(690px, 100%);
        display: flex;
      }
      .say {
        flex: 1;
        min-width: 0;
        height: var(--vb-line, 52px);
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 0 16px;
        border-radius: 17px;
        text-align: start;
      }
      .say > svg {
        color: var(--fp3d-muted);
      }
      .text {
        flex: 1;
        min-width: 0;
        font-size: 15px;
        line-height: 1.25;
        font-weight: 600;
        overflow: hidden;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
      }
      .ghost {
        width: 48px;
        height: var(--vb-line, 52px);
        display: grid;
        place-items: center;
        border-radius: 17px;
      }
      .flip {
        color: var(--fp3d-muted);
      }
      .flip[aria-pressed="true"] {
        color: var(--fp3d-accent);
      }
      .rows .ghost {
        height: var(--vb-row, 44px);
      }
      .vals {
        display: flex;
        gap: 14px;
        margin-inline-end: 4px;
      }
      .val {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .val svg {
        color: var(--fp3d-muted);
      }
      .val.solar svg {
        color: var(--fp3d-warm, #ffb547);
      }
      .val.battery svg {
        color: var(--fp3d-ok, #4ade80);
      }
      .dot {
        flex: none;
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: var(--fp3d-ok, #4ade80);
      }
      .dot.l1 {
        background: var(--fp3d-warm, #ffb547);
      }
      .dot.l2 {
        background: var(--fp3d-danger);
      }
      /* a phone, the whole house: one line only when something asks for a look */
      .ask {
        position: absolute;
        left: 50%;
        bottom: calc(var(--vb-h, 100px) + 12px);
        transform: translateX(-50%);
        max-width: calc(100% - 32px);
        min-height: 44px;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 6px 16px;
        border-radius: 22px;
        background: var(--plate);
        box-shadow: var(--fp3d-shadow);
        font-weight: 600;
        text-align: start;
      }
      .count {
        flex: none;
        min-width: 20px;
        padding: 0 6px;
        box-sizing: border-box;
        border-radius: 10px;
        background: #ffb547;
        color: #1a1204;
        font: 700 12px/20px var(--fp3d-font);
        text-align: center;
      }
      @media (hover: hover) {
        .say:hover,
        .ghost:hover {
          background: var(--hover);
        }
      }

      /* the sheet stands on the rows: a floor or a room is still one tap away under it */
      .sheet {
        position: absolute;
        z-index: 1;
        left: 50%;
        bottom: calc(var(--vb-h, 150px) + var(--fp3d-tt-h, 0px) + 8px);
        transform: translateX(-50%);
        width: min(690px, calc(100% - 24px));
        max-height: calc(100% - var(--vb-h, 150px) - var(--fp3d-tt-h, 0px) - 20px);
        pointer-events: auto;
      }
      .veil {
        position: absolute;
        inset: 0;
        background: rgba(2, 6, 14, 0.5);
        pointer-events: auto;
      }

      /* beside an open room's panel */
      @container fp3d (min-width: 701px) {
        :host([room]) :is(.foot, .check, .sheet) {
          left: calc((100% - 374px) / 2);
        }
        :host([room]) :is(.foot, .check) {
          width: calc(100% - 398px);
        }
        :host([room]) .sheet {
          width: min(690px, calc(100% - 398px));
        }
      }
      @container fp3d (min-width: 701px) and (max-width: 1100px) {
        :host([room]) .vals {
          display: none;
        }
      }
      /* a tablet held upright has the room as a sheet over its whole width */
      @container fp3d ((orientation: portrait) and (max-width: 1000px)) {
        :host([room]) :is(.foot, .check, .sheet) {
          left: 50%;
        }
        :host([room]) :is(.foot, .check) {
          width: calc(100% - 24px);
        }
        :host([room]) .sheet {
          width: min(690px, calc(100% - 24px));
        }
        :host([room]) .vals {
          display: flex;
        }
      }
      /* the clock stays in sight over an open sheet */
      @container fp3d (max-width: 940px) {
        .sheet {
          max-height: calc(100% - var(--vb-h, 150px) - var(--fp3d-tt-h, 0px) - 92px);
        }
      }
      /* a phone held sideways: the two rows share one, the sheet takes the height there is */
      @media ${unsafeCSS(SHORT_MEDIA)} {
        .rows {
          flex-direction: row-reverse;
          max-width: 100%;
        }
        .rows > * {
          flex: 0 1 auto;
          min-width: 0;
        }
        .rows > fp3d-chip-row {
          flex-shrink: 4;
        }
        /* beside the clock */
        .sheet,
        :host([room]) .sheet {
          left: auto;
          right: 12px;
          transform: none;
          bottom: 8px;
          width: min(640px, calc(100% - 164px));
          max-height: calc(100% - 16px);
        }
      }

      /* a phone: one surface along the foot, the rows on the buttons */
      @media ${unsafeCSS(PHONE_MEDIA)} {
        .foot,
        :host([room]) .foot {
          left: 0;
          width: 100%;
          bottom: var(--fp3d-tt-h, 0px);
          transform: none;
          z-index: 2;
          background: var(--fp3d-chrome-solid);
          border-top: 1px solid var(--fp3d-line);
          align-items: stretch;
        }
        .rows {
          align-items: stretch;
          max-width: none;
        }
        .floors fp3d-chip-row {
          flex: 1;
        }
        .plate {
          background: none;
          box-shadow: none;
          border-radius: 0;
        }
        .dock {
          display: flex;
          padding: 0 4px var(--fp3d-safe-b, env(safe-area-inset-bottom, 0px));
          border-top: 1px solid color-mix(in srgb, var(--fp3d-line) 60%, transparent);
        }
        .slot {
          position: relative;
          flex: 1 1 0;
          min-width: 0;
          height: var(--vb-line, 54px);
          display: grid;
          justify-items: center;
          align-content: center;
          gap: 3px;
          font-size: 11.5px;
          line-height: 1.15;
          font-weight: 550;
          color: var(--fp3d-muted);
          border-radius: 14px;
        }
        .slot span {
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .slot[aria-expanded="true"] {
          color: var(--fp3d-accent);
        }
        .slot .dot {
          position: absolute;
          top: 8px;
          left: calc(50% + 10px);
          box-shadow: 0 0 0 2px var(--fp3d-chrome-solid);
        }
        .sheet,
        :host([room]) .sheet {
          left: 0;
          z-index: 1;
          width: 100%;
          transform: none;
          bottom: calc(var(--vb-line, 54px) + var(--fp3d-safe-b, env(safe-area-inset-bottom, 0px)) + var(--fp3d-tt-h, 0px));
          max-height: calc(100% - var(--vb-line, 54px) - var(--fp3d-safe-b, env(safe-area-inset-bottom, 0px)) - var(--fp3d-tt-h, 0px) - 100px);
        }
        /* the rows make way for the sheet, which has the rooms itself; the buttons stay */
        :host([sheet]) .rows {
          visibility: hidden;
        }
        :host([sheet]) .foot {
          background: none;
          border-color: transparent;
          pointer-events: none;
        }
        :host([sheet]) .dock {
          background: var(--fp3d-chrome-solid);
          border-color: var(--fp3d-line);
        }
        .check,
        :host([room]) .check {
          left: 8px;
          width: calc(100% - 16px);
          bottom: calc(8px + var(--fp3d-safe-b, env(safe-area-inset-bottom, 0px)));
          transform: none;
          max-width: none;
        }
      }
    `,
  ];
}

defineElement("fp3d-view-bar", Fp3dViewBar);
