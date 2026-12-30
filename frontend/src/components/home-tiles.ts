// The first screen's tiles and the line of the house's power under them (#813, #860). Which tiles, and what they say, is
// home-tiles.ts's; this element draws them, switches (with "Undo" at the same place) and asks the bar for the rest
// (tile-do). Four places to a page, the next page lies to the side (one swipe). A long press, a right click or the menu
// key on a tile opens the page that changes it (tile-change).
//
// On a larger screen (`row`, #863) all of them are one low row above the bar, as many as fit, the others to the side.

import { css, html, LitElement, nothing } from "lit";
import { defineElement } from "../define.ts";
import { devicePrefs } from "../device-prefs.ts";
import { stillUrl } from "../device-popup-model.ts";
import type { ChipView } from "../energy-chips.ts";
import { runButton } from "../devices.ts";
import { floorTiles, houseTiles, starts, tileFacts, tileThere, tileView, viewIds, type TileDeed, type TileView } from "../home-tiles.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { need } from "../lazy-part.ts";
import type { LitRoom } from "../lights-once.ts";
import { loadViewParts, viewKit } from "../load-parts.ts";
import type { Building } from "../model.ts";
import { openMoreInfo, toggleEntity } from "../markers.ts";
import { usedRooms } from "../room-rows.ts";
import type { RoomTile } from "../room-tiles.ts";
import { tokens } from "../styles.ts";
import { added, pagesOf, type Placed } from "../tile-list.ts";
import { switchUndo } from "../undo-bar.ts";
import type { HomeAssistant } from "../types.ts";
import type { ViewParts } from "../view-parts.ts";
import { faceBody, faceClass, faceCss, facePicture } from "./tile-face.ts";
import type { BarContext, BarInfo } from "./view-bar.ts";
import { UndoSpot } from "./undo-spot.ts";
import { ICON, icon } from "./view-icons.ts";

/** How long a finger rests on a tile before it asks for another device. */
const HOLD_MS = 550;
/** The door's picture is a still: a new one now and then, while somebody can see it. */
const PICTURE_MS = 60_000;

export class Fp3dHomeTiles extends LitElement {
  static properties = {
    hass: { attribute: false },
    building: { attribute: false },
    rooms: { attribute: false },
    lit: { attribute: false },
    energy: { attribute: false },
    guarded: { attribute: false },
    chips: { attribute: false },
    floorId: { attribute: false },
    canEdit: { attribute: false },
    ctx: { attribute: false },
    info: { attribute: false },
    row: { type: Boolean, reflect: true },
    _more: { state: true },
    _tick: { state: true },
    _dead: { state: true },
    _armed: { state: true },
    _page: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare building: Building | null;
  declare rooms: RoomTile[];
  declare lit: LitRoom[];
  declare energy: BarInfo["energy"];
  /** Devices that ask first: "Off" for all lights leaves them alone. */
  declare guarded: ReadonlySet<string>;
  /** The own values of the house: the last pages. */
  declare chips: ChipView[];
  /** The floor in sight: its lights and rooms instead of the house's tiles. */
  declare floorId: string | null;
  declare canEdit: boolean;
  /** What the view shows now, for the tiles that switch a part of it (view-parts.ts). */
  declare ctx: BarContext | null;
  declare info: BarInfo | null;
  private parts: ViewParts = new Map();
  /** The tiles by their keys: now, and as they were drawn before. */
  private keys: string[] = [];
  private drawn: string[] = [];
  /** One low row, for a larger screen (#863). */
  declare row: boolean;
  /** The row goes on: to its start, to its end; null: all of it shows. */
  private declare _more: { start: boolean; end: boolean } | null;
  private wide: ResizeObserver | undefined;
  private declare _tick: number;
  /** A picture that did not load: its address; the next one is tried again. */
  private declare _dead: string | null;
  /** The tile that asked "Tap again" (its key). */
  private declare _armed: string | null;
  /** The page of tiles in sight. */
  private declare _page: number;
  private calm: ReturnType<typeof setTimeout> | undefined;
  private readonly undo = new UndoSpot(this);
  private timer: ReturnType<typeof setInterval> | undefined;
  private first: ReturnType<typeof setTimeout> | undefined;
  private hold: ReturnType<typeof setTimeout> | undefined;
  private held = false;
  private second: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    this.building = null;
    this.rooms = [];
    this.lit = [];
    this.energy = [];
    this.guarded = new Set();
    this.chips = [];
    this.floorId = null;
    this.canEdit = false;
    this.ctx = null;
    this.info = null;
    this.row = false;
    this._more = null;
    this._tick = 0;
    this._dead = null;
    this._armed = null;
    this._page = 0;
  }

  connectedCallback(): void {
    super.connectedCallback();
    // the picture comes after the house: the first seconds belong to the 3D view
    this.first = setTimeout(() => (this._tick = Date.now()), 2500);
    this.timer = setInterval(() => document.visibilityState === "visible" && (this._tick = Date.now()), PICTURE_MS);
    if (this.row && typeof ResizeObserver === "function") (this.wide = new ResizeObserver(() => this.ends())).observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.first);
    clearInterval(this.timer);
    clearTimeout(this.hold);
    clearTimeout(this.calm);
    clearTimeout(this.second);
    this.wide?.disconnect();
    this._armed = null;
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private fire(type: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  /** "Ask first": the second tap within four seconds does it. True: this was the first. */
  private asks(v: TileView, ask: boolean | undefined): boolean {
    clearTimeout(this.calm);
    const first = !!ask && this._armed !== v.key;
    this._armed = first ? v.key : null;
    if (first) this.calm = setTimeout(() => (this._armed = null), 4000);
    return first;
  }

  private tap(v: TileView): void {
    if (this.held) return void (this.held = false);
    if (this.asks(v, v.ask)) return;
    const { what, value, data, flip } = v.open;
    const hass = this.hass!;
    if (what === "info") return value ? openMoreInfo(this, value) : undefined;
    if (what === "path" || what === "service") runButton(hass, this, { action: what === "path" ? "navigate" : what, target: value, data }, (error) => this.t("service_failed", { error }));
    else if (flip) this.flip(v, flip);
    else if (what === "view") viewKit!.runPart(this.parts.get(value!)!, this, { hass, prefs: devicePrefs });
    else this.fire("tile-do", v.open satisfies TileDeed);
    if (starts(v.open)) this.flash(v.key);
  }

  /** Switches what the tile is about; the way back stands at its button, else in the message. */
  private flip(v: TileView, { ids, to }: NonNullable<TileDeed["flip"]>): void {
    if (!to) toggleEntity(this.hass!, ids[0]!);
    else if (v.button) this.undo.switch(this.hass!, v.key, ids, to);
    else void switchUndo(this.hass!, ids, to, { from: this, name: ids.length === 1 ? v.name : null });
  }

  /** What was started has no page that opens: the tile lights up for a moment. */
  private flash(key: string): void {
    this.renderRoot.querySelector<HTMLElement>(`[data-tile="${CSS.escape(key)}"]`)?.animate?.([{ boxShadow: "inset 0 0 0 3px var(--fp3d-accent)" }, { boxShadow: "inset 0 0 0 3px transparent" }], 900);
  }

  /** Another floor starts at its first tiles; a tile that was just added is in sight (#882). */
  protected updated(changed: Map<string, unknown>): void {
    if (this.row) this.ends();
    else if (changed.has("building") && !this.floorId) {
      const was = changed.get("building") as Building | null | undefined;
      const more = was && was.settings.home_tiles !== this.building?.settings.home_tiles ? added(this.drawn, this.keys) : null;
      if (more !== null) this.showTile(more);
    }
    this.drawn = this.keys;
    if (!changed.has("floorId") || !this._page) return;
    this.renderRoot.querySelector(".pages")?.scrollTo?.({ left: 0 });
    this._page = 0;
  }

  /** Goes to the page of a tile. */
  private showTile(key: string): void {
    const el = this.renderRoot.querySelector<HTMLElement>(".pages");
    const page = el ? [...el.children].findIndex((p) => p.querySelector(`[data-tile="${CSS.escape(key)}"]`)) : -1;
    if (page < 0) return;
    el!.scrollTo?.({ left: page * (this.matches(":dir(rtl)") ? -1 : 1) * el!.clientWidth });
    this._page = page;
  }

  private readonly swiped = (e: Event) => {
    const el = e.currentTarget as HTMLElement;
    this._page = Math.round(Math.abs(el.scrollLeft) / Math.max(1, el.clientWidth));
  };

  /** Is there more of the row to either side? */
  private readonly ends = (): void => {
    const el = this.renderRoot.querySelector<HTMLElement>(".pages");
    if (!el || !this.row) return;
    const at = Math.abs(el.scrollLeft);
    const rest = el.scrollWidth - el.clientWidth;
    const was = this._more;
    const now = rest > 4 ? { start: at > 4, end: at < rest - 4 } : null;
    if (was?.start !== now?.start || was?.end !== now?.end) this._more = now;
  };

  /** The next tiles of the row, or the ones before. */
  private turn(by: 1 | -1): void {
    const el = this.renderRoot.querySelector<HTMLElement>(".pages");
    if (!el) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: by * (this.matches(":dir(rtl)") ? -1 : 1) * el.clientWidth, behavior: calm ? "auto" : "smooth" });
  }

  private arrow(by: 1 | -1) {
    if (!this._more) return nothing;
    const word = this.t(by > 0 ? "next" : "previous");
    return html`<button class="turn ${by > 0 ? "end" : ""}" ?disabled=${!(by > 0 ? this._more.end : this._more.start)} aria-label=${word} title=${word} @click=${() => this.turn(by)}>${icon(by > 0 ? ICON.right : ICON.back, 20)}</button>`;
  }

  private readonly press = (slot: number) => (e: PointerEvent) => {
    this.held = false;
    clearTimeout(this.hold);
    if (!this.canEdit || this.floorId || e.button > 0) return;
    const { clientX: x, clientY: y } = e;
    const off = (m?: Event) => {
      if (m instanceof PointerEvent && m.type === "pointermove" && Math.hypot(m.clientX - x, m.clientY - y) < 10) return;
      clearTimeout(this.hold);
      for (const k of ["pointerup", "pointercancel", "pointermove"]) window.removeEventListener(k, off, true);
    };
    for (const k of ["pointerup", "pointercancel", "pointermove"]) window.addEventListener(k, off, true);
    this.hold = setTimeout(() => {
      off();
      this.held = true;
      this.change(slot);
    }, HOLD_MS);
  };

  private readonly menu = (slot: number) => (e: Event) => {
    if (!this.canEdit || this.floorId) return;
    e.preventDefault();
    clearTimeout(this.hold);
    // the long press may have asked already
    if (!this.held) this.change(slot);
  };

  /** The page opens under the finger that still rests: lifting it is no tap on what lies there now. */
  private change(slot: number): void {
    const kinds = ["mousedown", "mouseup", "click"] as const;
    const stop = (e: Event) => {
      e.stopPropagation();
      e.preventDefault();
    };
    const off = () => {
      for (const k of kinds) window.removeEventListener(k, stop, true);
      window.removeEventListener("pointerdown", off, true);
    };
    for (const k of kinds) window.addEventListener(k, stop, true);
    window.addEventListener("pointerdown", off, true);
    this.fire("tile-change", slot);
  }

  private button(v: TileView) {
    const at = v.key;
    if (this.undo.at === at) return html`<button class="act undo" aria-label=${this.t("undo")} @click=${() => this.undo.undo()}>${icon(ICON.undo, 24)}<span>${this.t("undo")}</span></button>`;
    const b = v.button;
    if (!b) return nothing;
    const ids = b.ids.length > 1 ? b.ids.filter((id) => !this.guarded.has(id)) : b.ids;
    if (!ids.length) return nothing;
    const go = () => !this.asks(v, v.askButton) && this.undo.switch(this.hass!, at, ids, b.to === "on" ? "on" : "off");
    return html`<button class="act ${b.to}" aria-label=${`${v.title}: ${b.label}`} @click=${go}>${icon(ICON.power, 24)}<span>${b.label}</span></button>`;
  }

  private tile({ item: v, ...place }: Pick<Placed<TileView>, "item" | "row" | "col" | "full">) {
    const src = v.camera && this._tick ? stillUrl(this.hass!.states[v.camera], this._tick) : null;
    const picture = src && src !== this._dead ? src : null;
    const act = this.button(v);
    const again = this._armed === v.key ? this.t("home_again") : null;
    const body = faceBody(v, again);
    return html`<div class=${faceClass(v, { place, picture, button: act !== nothing, label: this.undo.at === v.key ? this.t("undo") : null, again })} style=${this.row && place.full ? "grid-column: span 2" : nothing} data-tile=${v.key}>
      ${picture ? facePicture(picture, () => (this._dead = picture)) : nothing}
      ${v.open.what === "none"
        ? html`<div class="main" @pointerdown=${this.press(v.slot)} @contextmenu=${this.menu(v.slot)}>${body}</div>`
        : html`<button class="main" aria-haspopup=${starts(v.open) || v.open.what === "path" || v.open.what === "view" ? nothing : "dialog"} aria-pressed=${v.pressed === undefined ? nothing : `${v.pressed}`} aria-current=${v.here ? "true" : nothing} @pointerdown=${this.press(v.slot)} @contextmenu=${this.menu(v.slot)} @click=${() => this.tap(v)}>${body}</button>`}
      ${act}
    </div>`;
  }

  /** A timer counts by itself: its tile is drawn again each second while somebody can see it. */
  private count(views: readonly TileView[]): void {
    clearTimeout(this.second);
    if (views.some((v) => v.ticks)) this.second = setTimeout(() => (document.visibilityState === "visible" ? this.requestUpdate() : this.count(views)), 1000);
  }

  private power() {
    const of = (cls: string) => this.energy.find((e) => e.cls === cls);
    const house = of("total") ?? this.energy[0];
    if (!house) return nothing;
    const battery = of("battery");
    const sun = of("solar");
    const side = battery ? `${this.t("now_battery")} ${battery.value.split(" · ").at(-1)}` : sun && sun !== house ? `${sun.label} ${sun.value}` : "";
    return html`<button class="power" @click=${() => this.fire("tile-do", { what: "energy", value: null })}>
      ${icon(ICON.grid, 22)}<b>${house.cls === "total" ? this.t("home_uses", { value: house.value }) : `${house.label} ${house.value}`}</b>${side ? html`<small>${side}</small>` : nothing}${icon(ICON.right, 16)}
    </button>`;
  }

  protected render() {
    const hass = this.hass;
    const b = this.building;
    if (!hass || !b) return nothing;
    const facts = tileFacts(hass, b, this.rooms);
    const floor = this.floorId;
    const all = floor ? floorTiles(floor, this.rooms, usedRooms(hass, b)) : houseTiles(hass, b, facts, this.rooms, this.chips).tiles;
    if (all.some((x) => viewIds(x).length)) {
      // (all at once: a tile that comes later would push the others away)
      if (!viewKit || !this.ctx) {
        need(loadViewParts);
        void loadViewParts().then(() => this.requestUpdate(), () => undefined);
        return nothing;
      }
      this.parts = viewKit.partsById(viewKit.viewParts({ hass, building: b, ctx: this.ctx, info: this.info, prefs: devicePrefs }));
    }
    const tiles = all.filter((x) => !x.spec || tileThere(hass, b, facts, this.rooms, this.chips, x, this.parts));
    const wide = new Set(tiles.filter((x) => x.spec?.wide).map((x) => x.slot));
    const views = tiles.map((x) => tileView(hass, b, x, facts, this.rooms, this.lit, this.guarded, this.chips, this.parts));
    this.count(views);
    this.keys = views.map((v) => v.key);
    if (this.row) {
      if (!views.length) return nothing;
      const full = (v: TileView) => wide.has(v.slot);
      return html`${this.arrow(-1)}
        <div class="pages" @scroll=${this.ends}>
          <div class="tiles" role="group" aria-label=${this.t("home_first_screen")} style="--count: ${views.reduce((n, v) => n + (full(v) ? 2 : 1), 0)}">${views.map((v) => this.tile({ item: v, row: 0, col: 0, full: full(v) }))}</div>
        </div>
        ${this.arrow(1)}`;
    }
    const pages = pagesOf(views, (v) => wide.has(v.slot));
    const name = floor ? (b.floors.find((f) => f.id === floor)?.name ?? "") : "";
    return html`${pages.length
      ? html`<div class="pages" @scroll=${pages.length > 1 ? this.swiped : nothing}>
            ${pages.map((p) => html`<div class="tiles" role="group" aria-label=${name || this.t("home_first_screen")}>${p.map((x) => this.tile(x))}</div>`)}
          </div>
          ${pages.length > 1 ? html`<div class="dots" aria-hidden="true">${pages.map((_, i) => html`<i class=${i === this._page ? "at" : ""}></i>`)}</div>` : nothing}`
      : nothing}${floor ? nothing : this.power()}`;
  }

  static styles = [
    tokens,
    faceCss,
    css`
      :host {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        pointer-events: none;
        /* one card for all of it: the house is the picture, this steps back (#851) */
        overflow: hidden;
        border-radius: 22px;
        background: var(--fp3d-chrome-solid);
        color: var(--fp3d-text);
        box-shadow: var(--fp3d-shadow);
      }
      /* the favourites lie to the side: one swipe */
      .pages {
        display: flex;
        overflow-x: auto;
        overscroll-behavior-x: contain;
        scroll-snap-type: x mandatory;
        scrollbar-width: none;
        pointer-events: auto;
      }
      .pages::-webkit-scrollbar {
        display: none;
      }
      .pages > .tiles {
        flex: none;
        width: 100%;
        box-sizing: border-box;
        scroll-snap-align: start;
        scroll-snap-stop: always;
      }
      /* a page that is not full keeps the size of the tiles (#882) */
      .pages > .tiles:nth-child(n + 2) {
        grid-template-rows: 1fr 1fr;
      }
      .dots {
        display: flex;
        justify-content: center;
        gap: 6px;
        height: 5px;
        padding: 5px 0 4px;
      }
      .dots i {
        width: 5px;
        height: 5px;
        border-radius: 3px;
        background: color-mix(in srgb, var(--fp3d-text) 40%, transparent);
        transition: width 0.15s;
      }
      .dots .at {
        width: 14px;
        background: color-mix(in srgb, var(--fp3d-text) 75%, transparent);
      }
      .tiles {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      button {
        font: inherit;
        color: inherit;
        border: 0;
        background: none;
        padding: 0;
        margin: 0;
        cursor: pointer;
        pointer-events: auto;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      button:focus-visible {
        outline: 3px solid var(--fp3d-accent);
        outline-offset: -3px;
      }
      svg {
        flex: none;
        display: block;
      }
      .power {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 46px;
        padding: 4px 12px 4px 14px;
        border-top: 1px solid var(--line);
        text-align: start;
      }
      .power b {
        flex: 1 1 auto;
        min-width: 0;
        font-size: min(0.9375rem, 24px);
        text-wrap: balance;
      }
      .power > svg:first-child {
        color: var(--fp3d-accent);
      }
      .power > svg:last-child {
        color: var(--fp3d-muted);
      }
      /* a long language gives the house a second line; the battery's figure is never cut */
      .power small {
        flex: none;
      }
      @media (hover: hover) {
        .main:hover,
        .turn:not(:disabled):hover,
        .power:hover {
          background-color: color-mix(in srgb, var(--fp3d-text) 6%, transparent);
        }
      }
      /* a short phone: the picture of the house keeps its room */
      @media (max-height: 700px) {
        .power {
          display: none;
        }
      }
      /* ---- one row, on a larger screen (#863) ---- */
      :host([row]) {
        --tile-h: 64px;
        display: flex;
        align-items: stretch;
        border-radius: 20px;
      }
      :host([row]) .pages {
        flex: 1;
        min-width: 0;
        scroll-snap-type: x proximity;
      }
      :host([row]) .tiles {
        /* as many as there is room for, all of one width; few tiles share the whole of it */
        --n: 1;
        width: 100%;
        grid-template-columns: none;
        grid-auto-flow: column;
        grid-auto-columns: calc(100% / min(var(--n), var(--count)));
        scroll-snap-align: none;
      }
      :host([row]) .tile {
        scroll-snap-align: start;
      }
      :host([row]) .tile:not(:last-child) {
        border-inline-end: 1px solid var(--line);
      }
      @container (min-width: 23rem) {
        :host([row]) .tiles {
          --n: 2;
        }
      }
      @container (min-width: 34rem) {
        :host([row]) .tiles {
          --n: 3;
        }
      }
      @container (min-width: 45rem) {
        :host([row]) .tiles {
          --n: 4;
        }
      }
      @container (min-width: 57rem) {
        :host([row]) .tiles {
          --n: 5;
        }
      }
      @container (min-width: 69rem) {
        :host([row]) .tiles {
          --n: 6;
        }
      }
      @container (min-width: 82rem) {
        :host([row]) .tiles {
          --n: 7;
        }
      }
      @container (min-width: 96rem) {
        :host([row]) .tiles {
          --n: 8;
        }
      }
      .turn {
        flex: none;
        width: 44px;
        display: grid;
        place-items: center;
        color: var(--fp3d-text);
      }
      .turn:not(.end) {
        border-inline-end: 1px solid var(--line);
      }
      /* while the row goes on, the last tile in sight has that line */
      .turn.end:disabled {
        border-inline-start: 1px solid var(--line);
      }
      .turn:disabled {
        color: color-mix(in srgb, var(--fp3d-text) 30%, transparent);
        cursor: default;
      }
      :host(:dir(rtl)) .turn svg {
        scale: -1 1;
      }
      /* very large text: the words before the signs (rem here is the size the reader chose) */
      .pages,
      .power {
        container-type: inline-size;
      }
      @container (max-width: 15rem) {
        .power small {
          display: none;
        }
      }
    `,
  ];
}

defineElement("h3d-home-tiles", Fp3dHomeTiles);
