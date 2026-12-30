// What stands over the panel's 3D view (#754, #808, #813), in the same order on every screen: how the house is, the floors,
// what one switches most, and the way to everything else.
//
// A phone: one button with the state of the house and the search at the top; the floors as a short lift at the right edge;
// four tiles and the power at the thumb (home-tiles.ts); a tab bar that never hides: House, Rooms, Cameras, More.
// A wider screen: one line at the foot. With the whole house it says how it is, switches the lights off and leads on; with
// a floor or a room it is the way back, the rooms beside it and all rooms. The floors are the same lift. A computer has all
// rooms in a column at the left (room-column.ts) and keeps the line of the house. Nothing here moves when a panel opens
// (#804). What opens from it is view-more.ts, a chunk of its own. The element shows and asks (event bar-do); the panel does it.

import type { CardWhen } from "../card-rests.ts";
import { css, html, LitElement, nothing, unsafeCSS, type PropertyValues, type TemplateResult } from "lit";
import { BackLayers, lateOpener } from "../back-stack.ts";
import { defineElement } from "../define.ts";
import { formatNumber, translate, uiLanguage, type I18nKey } from "../i18n.ts";
import { need } from "../lazy-part.ts";
import { keyFor } from "../key-for.ts";
import { loadHomeList, loadHomeTiles, loadRoomColumn, loadViewMore } from "../load-parts.ts";
import { shortFloorNames } from "../floor-names.ts";
import { cleanName } from "../names.ts";
import { homeState, outsideText, type HomeState } from "../home-state.ts";
import type { TileDeed } from "../home-tiles.ts";
import { litRooms, type LitRoom } from "../lights-once.ts";
import { openMoreInfo } from "../markers.ts";
import type { Building } from "../model.ts";
import { nowAct, nowLabels, nowWords } from "../now-words.ts";
import type { ChipView } from "../energy-chips.ts";
import { nowItems, nowStops, type NowAction, type NowInput, type NowItem, type NowStop, type NowTarget } from "../now.ts";
import { PHONE_MEDIA, SHORT_MEDIA } from "../phone.ts";
import { controls, tokens } from "../styles.ts";
import { besideSheet, placeParts, type PlaceInput } from "../view-places.ts";
import { confirmEntities, runButton } from "../devices.ts";
import { withRoomAsks } from "../room-asks.ts";
import { callServiceSafe } from "../failure.ts";
import { usedRooms, usedRoomsSoon } from "../room-rows.ts";
import { roomTiles, type RoomTile } from "../room-tiles.ts";
import type { HomeAssistant } from "../types.ts";
import { formatTime, timeStyleOf } from "../time-text.ts";
import { quietTaps, tapOutside } from "../tap-outside.ts";
import { offerUndo, undoClear, type UndoOffer } from "../undo-bar.ts";
import { weatherEntity } from "../weather.ts";
import { nightAt, weatherMark } from "../weather-icon.ts";
import { openWeather } from "../weather-open.ts";
import "./chip-row.ts";
import type { NowMode } from "./now-list.ts";
import { barLevel, barRows, type BarPlace } from "../room-groups.ts";
import { UndoSpot } from "./undo-spot.ts";
import { ICON, icon, valueIcon } from "./view-icons.ts";

/** What the bar reads of the 3D view each time it draws. */
export interface BarInfo {
  energy: { cls: string; label: string; value: string }[];
  /** A tap on it opens the power flow (#871), not yet the sheet. */
  flow?: boolean;
  /** The power flow shows (null: this home has none), and which colour the floors have. */
  flows?: boolean | null;
  heat?: string;
  /** The saved view the camera stands at, by its id. */
  saved?: string | null;
  walk: boolean;
  /** One can walk here, once the 3D view shows. */
  walkable?: boolean;
  walking: boolean;
  mic: boolean;
  canSave: boolean;
  stats: string;
  central: boolean;
  centralOpen: boolean;
  /** The floating cards one can switch, as they are now. */
  cardList?: { key: string; name: string; icon: string; on: boolean; when: CardWhen }[];
  /** Switched-on extensions with pages of their own: the favourites' menu lists them. */
  modules?: boolean;
  /** The weather stands beside the clock: the line does not say the temperature again. */
  weather?: boolean;
  /** Power is cheap now: a phone says it in the line of the state, a wide screen beside the clock. */
  cheap?: boolean;
  /** The own values of the house (#621): tiles on a phone. */
  chips?: ChipView[];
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
  cards: { total: number; hidden: number };
  plan2d: boolean;
  /** The flat plan of the whole house: it draws one floor, the first screen stays the house's. */
  planOfHouse?: boolean;
  timeTravel: boolean;
  look: string;
  canEdit: boolean;
  share: boolean;
  /** A locked wall tablet: no editor, no settings, no time travel. */
  tablet: boolean;
  /** Home Assistant's own menu is out of sight: "More" offers it. */
  haMenu: boolean;
  /** Its button stands in the bar (#848), else it is a row under More. */
  haButton?: boolean;
  /** Messages the person put away. */
  notices: number;
  solo: boolean;
  /** This device shows the tiles of the first screen on a larger screen too (#863). */
  tilesOn?: boolean;
  /** The home's name, for someone without the home switcher. */
  homeName: string;
  /** The home shown, and all of them where the home switcher is on (else none). */
  homeId?: string | null;
  homes?: { id: string; name: string }[];
  /** Its button says "Homes", not the name of the home shown. */
  homesWord?: boolean;
}

/** What lies over the picture at each of its edges (CSS px of the view). */
export interface Covered {
  top: number;
  right: number;
  bottom: number;
  left: number;
  wide?: number;
}

/**
 * What is open over the view. Pages of the tab bar: "rooms", "more"; behind More: "views" (behind it "shows", what the 3D view
 * draws, and "cards", the floating ones), "change", "covers"; from the first screen: "now" (what is going on), "find", "lights", "night", "tile" (the tiles themselves, to change them); "check" goes
 * through the house.
 */
export type BarSheet = "more" | "find" | "now" | "covers" | "check" | "rooms" | "lights" | "night" | "tile" | "views" | "shows" | "cards" | "change" | "favs" | "recent" | null;
/** The page each one is reached from: Back and the arrow lead to it again. */
const UNDER: Partial<Record<NonNullable<BarSheet>, readonly BarSheet[]>> = { favs: ["more"], views: ["more"], change: ["more"], covers: ["more"], tile: ["change", "more"], shows: ["views"], cards: ["views"], recent: ["more"] };

/** A window for the column of rooms: wide, and with a mouse (a wall tablet has the lift and the row of rooms). */
export const COLUMN_MEDIA = "(min-width: 1200px) and (min-height: 560px) and (hover: hover) and (pointer: fine)";

type Tab = "house" | "rooms" | "cameras" | "more";

/** The page of the menu the next bar opens with. */
let again: { sheet: BarSheet; trail: BarSheet[] } | null = null;

export class Fp3dViewBar extends LitElement {
  static properties = {
    hass: { attribute: false },
    building: { attribute: false },
    ctx: { attribute: false },
    view: { attribute: false },
    sheet: { reflect: true },
    bare: { type: Boolean, reflect: true },
    _phone: { state: true },
    _column: { state: true },
    _short: { state: true },
    _floors: { state: true },
    _homes: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare building: Building | null;
  declare ctx: BarContext;
  /** A getter: the view comes and goes with the host's rendering. */
  declare view: () => BarView | null;
  declare sheet: BarSheet;
  /** The rows are hidden (a tap on the sky): a phone keeps its tab bar. */
  declare bare: boolean;
  private declare _phone: boolean;
  private declare _column: boolean;
  /** A phone on its side: too low for the tiles. */
  private declare _short: boolean;
  private low: MediaQueryList | null = null;
  /** The list of floors is open (it is one small button else, #851). */
  private declare _floors: boolean;
  /** The list of homes is open. */
  private declare _homes: boolean;
  private query: MediaQueryList | null = null;
  private wide: MediaQueryList | null = null;
  private opener: HTMLElement | null = null;
  /** The pages that led to the open one, the last one last: Back goes there first. */
  private trail: BarSheet[] = [];
  private get parent(): BarSheet {
    return this.trail[this.trail.length - 1] ?? null;
  }
  /** The tile that is being changed (sheet "tile"); null: the page of all of them. */
  private slotAt: number | null = null;
  /** Opened with a key: the field takes the focus on a touch screen too. */
  private typing = false;
  /** The house check's stops as they were when it began: what is switched off on the way must not reorder them. */
  private stops: NowStop[] = [];
  private readonly backLayers = new BackLayers("bar");
  private readonly undo = new UndoSpot(this);
  private release: (() => void) | null = null;

  constructor() {
    super();
    this.building = null;
    this.view = () => null;
    this.sheet = null;
    this.bare = false;
    this._phone = false;
    this._column = false;
    this._short = false;
    this._floors = false;
    this._homes = false;
  }

  private readonly onPhone = () => {
    this._phone = !!this.query?.matches;
    this._column = !!this.wide?.matches;
    this._short = !!this.low?.matches;
    this.toggleAttribute("column", this._column);
    this.tellColumn();
  };

  /** The panel makes room for the column. */
  private tellColumn(): void {
    // the floors: a phone has the lift, a computer the column, everything between the list in the picture (#821)
    this.dispatchEvent(new CustomEvent("bar-column", { detail: { column: this._column, list: !this._phone && !this._column }, bubbles: true, composed: true }));
  }

  connectedCallback(): void {
    super.connectedCallback();
    if (again) {
      [this.trail, this.sheet] = [again.trail, again.sheet];
      again = null;
      this.dispatchEvent(new CustomEvent("bar-sheet", { detail: this.sheet, bubbles: true, composed: true }));
    }
    const media = (q: string) => (typeof matchMedia === "function" ? matchMedia(q) : null);
    this.query = media(PHONE_MEDIA);
    this.wide = media(COLUMN_MEDIA);
    this.low = media(SHORT_MEDIA);
    this.low?.addEventListener?.("change", this.onPhone);
    this.query?.addEventListener?.("change", this.onPhone);
    this.wide?.addEventListener?.("change", this.onPhone);
    this.onPhone();
    window.addEventListener("keydown", this.onKey, true);
    // the pages open at once: their code comes when the house stands
    this.early = setTimeout(() => need(loadViewMore), 8000);
    // the message "… off · Undo" stands above what is at the foot
    this.release = undoClear(() => this.atFoot());
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.query?.removeEventListener?.("change", this.onPhone);
    this.wide?.removeEventListener?.("change", this.onPhone);
    this.low?.removeEventListener?.("change", this.onPhone);
    this.outside?.();
    this.beside?.();
    this._floors = this._homes = false;
    window.removeEventListener("keydown", this.onKey, true);
    clearTimeout(this.early);
    this.release?.();
    this.backLayers.closeAll();
    // from a page of the menu to the settings: Back is that page again
    if (this.sheet && this.sheet !== "check") {
      const left = { sheet: this.sheet, trail: this.trail };
      lateOpener("bar:sheet", () => (again = left), () => (again = null));
      lateOpener("bar:under", () => undefined, () => undefined);
    }
    if (this.sheet === "check") this.view()?.quietCards(false);
    this.sheet = null;
  }

  /** A tap beside the sheet closes it and does nothing else (#836); the house check stays, as one looks at the house meanwhile. */
  private outside: (() => void) | null = null;
  private watchOutside(): void {
    this.outside?.();
    this.outside = this.sheet && this.sheet !== "check" ? tapOutside(() => [...this.renderRoot.children].filter((n) => !n.matches(".veil")), () => this.open(null)) : null;
  }

  /** The open list of floors goes with a tap beside it, too. */
  private beside: (() => void) | null = null;
  private showFloors(on: boolean): void {
    if (this._floors === on) return;
    this._floors = on;
    const root = this.renderRoot as ShadowRoot;
    const inside = !!root.activeElement?.closest?.(".lift");
    // the button and the list take each other's place: the focus goes along
    if (inside) void this.updateComplete.then(() => (root.querySelector(on ? '.lift [aria-pressed="true"]' : ".lift") as HTMLElement | null)?.focus({ preventScroll: true }));
  }

  /** Escape closes the sheet first; "/" and Ctrl+K open the search, as on many pages. */
  private readonly onKey = (e: KeyboardEvent) => {
    const slash = e.key === "/" && !(e.composedPath()[0] as HTMLElement).matches?.("input,textarea,select,[contenteditable]");
    if (this.bare && !this._phone) return;
    if (e.key === "Escape" && this._floors && !this.sheet) {
      if (!keyFor(e, (this.getRootNode() as ShadowRoot).host ?? this)) return;
      e.stopImmediatePropagation();
      this.showFloors(false);
    } else if (e.key === "Escape" && this.sheet) {
      if (!keyFor(e, (this.getRootNode() as ShadowRoot).host ?? this)) return;
      e.stopImmediatePropagation();
      if (e.repeat || this.renderRoot.querySelector<HTMLElement & { stepBack?(): boolean }>("h3d-view-more")?.stepBack?.()) return;
      this.open(this.parent, true);
    } else if ((slash || (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey)) && this.sheet !== "find" && !e.composedPath().some((n) => (n as Element).ariaModal === "true")) {
      e.preventDefault();
      this.typing = true;
      this.open("find");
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
    if (sheet) this._homes = false;
    if (sheet === was) return;
    if (sheet && !was) this.opener = (this.shadowRoot?.activeElement as HTMLElement | null) ?? null;
    if (sheet === "check") {
      const input = this.view()?.nowInput();
      this.stops = input && this.hass ? nowStops(input, nowWords(this.hass)) : [];
    }
    if ((sheet === "check") !== (was === "check")) this.view()?.quietCards(sheet === "check");
    // the check went from room to room: back to the house as it was
    if (was === "check") this.do("floor", this.ctx.floorId);
    const back = this.trail.indexOf(sheet);
    this.trail = back >= 0 ? this.trail.slice(0, back) : sheet && was && UNDER[sheet]?.includes(was) ? [...this.trail, was] : [];
    this.sheet = sheet;
    this.slotAt = null;
    // a second quick tap falls on nothing of what comes up in its place: the bar, or the next page (#836)
    if (was) quietTaps();
    this.dispatchEvent(new CustomEvent("bar-sheet", { detail: sheet, bubbles: true, composed: true }));
    if (!sheet && refocus) void this.updateComplete.then(() => this.opener?.focus());
  }

  /** The page that arranges the tiles of the first screen (#860), with one of them open or with all. */
  private changeTile(slot: number | null): void {
    this.open("tile");
    this.slotAt = slot;
    this.requestUpdate();
  }

  /** The focus on what leads on from here. */
  focusMain(): void {
    this.renderRoot.querySelector<HTMLElement>(".say, .home, .tab[aria-current]")?.focus();
  }

  /** The focus on the house's power, where the power flow was opened. */
  focusPower(): void {
    const el = this.renderRoot.querySelector<HTMLElement>(".vals, .power");
    el ? el.focus() : this.focusMain();
  }

  /** What of the bar lies over the house. */
  plates(): Element[] {
    return [...this.renderRoot.querySelectorAll(".head, .lift, .thumb, .line, .tabs")];
  }

  /** What the message with Undo keeps clear of: the rows, the bar of the time travel, a room's panel and row, the clock. */
  private atFoot(): Element[] {
    const all = (root: ParentNode | null | undefined, sel: string) => [...(root?.querySelectorAll?.(sel) ?? [])];
    const home = this.getRootNode?.() as ShadowRoot | undefined;
    const view = (this.view?.() as unknown as Element | null)?.shadowRoot;
    // a whole page (the settings) lies on all of it, also on what lets a finger through (undo-bar.ts sees the rest)
    const r = this.renderRoot?.querySelector?.(".line, .tabs")?.getBoundingClientRect();
    // (all that is there: the message itself may lie on it)
    const page = r && home?.elementsFromPoint ? home.elementsFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2).find((e) => home.contains(e)) : null;
    if (page && /-(page|editor|extensions)$/.test(page.localName)) return [];
    // nor is what lies under an open sheet, the tiles and the clock (#835)
    const s = this.renderRoot?.querySelector?.(".sheet")?.getBoundingClientRect();
    const under = (e: Element) => {
      const c = e.getBoundingClientRect();
      const y = (c.top + c.bottom) / 2;
      const x = (c.left + c.right) / 2;
      return !!s && y > s.top && y < s.bottom && x > s.left && x < s.right;
    };
    const rest = [
      ...all(this.renderRoot, ".thumb, .line, .tabs"),
      ...all(home, "h3d-room-panel"),
      ...all(home?.querySelector?.("h3d-time-bar")?.shadowRoot, ".bar"),
      ...all(view?.querySelector("h3d-room-strip")?.shadowRoot, ".row"),
      ...["h3d-mesh-panel", "h3d-health-panel", "h3d-alarm-panel", "h3d-irrigation-panel"].flatMap((n) => all(view?.querySelector(n)?.shadowRoot, ".chip")),
      ...all(view, ":is(.fp3d-clock, .fp3d-clockrow, .fp3d-thumbs):not([data-away])"),
    ];
    return [...all(this.renderRoot, ".sheet"), ...rest.filter((e) => !under(e))];
  }

  /** What the rows cover of the picture whose box is `view`: the house goes into the part that is left (#813). */
  covered(view: DOMRect): Covered {
    const box = (sel: string) => {
      const r = this.renderRoot?.querySelector?.(sel)?.getBoundingClientRect();
      return r && r.width > 0 && r.height > 0 ? r : null;
    };
    const head = box(".head");
    const foot = box(".thumb") ?? box(".line");
    // the floors: the list in the picture (a phone's small button lies on a corner of the garden, #851)
    const list = this._phone ? null : ((this.view() as unknown as Element | null)?.shadowRoot?.querySelector?.(".fp3d-thumbs")?.getBoundingClientRect() ?? null);
    const lift = list?.width ? list : null;
    const px = (v: number) => Math.max(0, Math.round(v));
    const side = lift ? view.width - Math.abs(lift.left - view.left) : 0;
    const left = !!lift && lift.left - view.left < view.width / 2;
    const beside = lift ? px(left ? lift.right - view.left : side) : 0;
    return { top: head ? px(head.bottom - view.top) : 0, bottom: foot ? px(view.bottom - foot.top) : 0, right: left ? 0 : beside, left: left ? beside : 0 };
  }

  /** Gives what floats over the picture its places; hands back what has to be watched. The floors are the bar's own. */
  place(input: PlaceInput): Element[] {
    const lift = this.renderRoot?.querySelector(".lift");
    const parts = placeParts({ ...input, taken: lift ? [...input.taken, lift] : input.taken, sheet: this.renderRoot?.querySelector(".sheet") });
    // a tile's words may wrap later, when its data comes
    return [...parts, ...(this.renderRoot?.querySelectorAll(".head, .thumb") ?? [])];
  }

  /** A sheet beside the house: what the house gets of the width (view-places.ts). */
  readonly besideSheet = besideSheet;

  /** The panel's own words, which it does not carry itself (every page of Home Assistant loads it). */
  say(offer: UndoOffer): void {
    offerUndo(offer);
  }

  nameOf(id: string): string {
    return this.hass ? cleanName(this.hass, id, { plan: this.building ?? undefined }) : id;
  }

  /** Closes what is open; false: nothing was. */
  close(): boolean {
    if (!this.sheet) return false;
    this.open(null, true);
    return true;
  }

  protected willUpdate(): void {
    // the switcher went away, or what covers the bar came
    if (this._homes && (!this.switcher || this.ctx.timeTravel || (this.bare && !this._phone))) this._homes = false;
    // the browser breaks long words by the rules of the language shown
    const lang = uiLanguage(this.hass);
    if (this.lang !== lang) this.lang = lang;
  }

  protected updated(changed: PropertyValues): void {
    if (changed.has("sheet")) {
      const sheet = this.sheet;
      const parent = this.parent;
      this.backLayers.syncAll([
        ["sheet", !!sheet, () => this.open(null), sheet ? () => this.open(sheet) : undefined],
        // a page behind More: Back leads to More, then to the house
        ["under", !!sheet && !!parent, () => this.open(parent)],
      ]);
      if (!sheet) this.typing = false;
      this.watchOutside();
    }
    if (changed.has("_homes")) this.toggleAttribute("homes-open", this._homes);
    if (changed.has("_floors")) {
      this.toggleAttribute("floors-open", this._floors);
      this.backLayers.syncAll([["floors", this._floors, () => this.showFloors(false)]]);
      this.beside?.();
      this.beside = this._floors ? tapOutside(() => [...this.renderRoot.querySelectorAll(".lift")], () => this.showFloors(false)) : null;
    }
    if (this.hass && this.building?.floors) usedRoomsSoon(this.hass, this.building);
    this.dispatchEvent(new CustomEvent("bar-drawn", { bubbles: true, composed: true }));
  }

  /** The state of the house in words. */
  private state(input: NowInput | null, info?: BarInfo, items: readonly NowItem[] = []): HomeState {
    const hass = this.hass;
    if (!hass || !input) return { title: this.t("now_title"), detail: "", parts: [], level: 0 };
    // the values are old: that is what one has to know first (#811)
    if (input.lost) {
      const since = this.t("no_connection_at", { time: formatTime(input.lost, timeStyleOf(hass)) });
      return { title: this.t("no_connection"), detail: since, parts: [since], level: 1 };
    }
    const weather = weatherEntity(hass, this.building?.settings?.weather_entity);
    return homeState(items, { nothingOpen: this.t("home_nothing_open"), cheap: this._phone && info?.cheap ? this.t("home_cheap") : null }, info?.weather || this._phone ? null : outsideText(hass, weather));
  }

  private go(what: string, value: string | null = null): void {
    this.open(null);
    this.do(what, value);
  }

  // ---- the parts every screen has ----

  /** Where one is, as one small button; a tap opens the floors, the top one first, the house at the foot. None in a home with one floor. */
  private lift() {
    const c = this.ctx;
    if (c.floors.length < 2) return nothing;
    const names = shortFloorNames(c.floors.map((f) => f.name));
    const at = c.floors.findIndex((f) => f.id === c.floorId);
    if (!this._floors) return html`<button data-goes class="lift one" aria-expanded="false" aria-label="${this.t("floors")}: ${c.floors[at]?.name ?? this.t("all_floors")}" @click=${() => this.showFloors(true)}>${icon(ICON.layers, 20)}<span>${names[at] ?? this.t("holo_house")}</span></button>`;
    const stop = (id: string | null, short: string, name: string) =>
      html`<button aria-pressed=${c.floorId === id} aria-label=${name} title=${name === short ? nothing : name} @click=${() => (this.showFloors(false), this.go("floor", id))}><span>${short}</span></button>`;
    return html`<nav data-goes class="lift ${c.floors.length > 4 ? "tight" : ""}" aria-label=${this.t("floors")}>${c.floors.map((f, i) => stop(f.id, names[i]!, f.name))}${c.plan2d ? nothing : stop(null, this.t("holo_house"), this.t("all_floors"))}</nav>`;
  }

  /** The home switcher: a button with the home shown. None unless it is on and there are two homes. */
  private get switcher(): boolean {
    return (this.ctx?.homes?.length ?? 0) > 1;
  }

  private homeButton(look: string, size = 22) {
    const c = this.ctx;
    if (!this.switcher || c.timeTravel) return nothing;
    const name = c.homes!.find((h) => h.id === c.homeId)?.name ?? c.homeName;
    const label = `${this.t("home_switch")}: ${name}`;
    return html`<button data-goes class="${look} pick" aria-expanded=${this._homes} aria-label=${label} title=${label} @pointerenter=${() => need(loadHomeList)} @click=${this.toggleHomes}>${icon(ICON.homes, size)}<span dir="auto">${c.homesWord ? this.t("home_switch_homes") : name}</span></button>`;
  }

  private readonly toggleHomes = () => {
    const on = !this._homes;
    if (on) this.open(null);
    this._floors = false;
    this._homes = on;
  };

  /** All homes; a tap opens one on this screen only. */
  private homeList() {
    if (!this._homes) return nothing;
    need(loadHomeList);
    return html`<h3d-home-list
      .homes=${this.ctx.homes}
      .home=${this.ctx.homeId}
      .label=${this.t("home_switch")}
      .button=${() => this.renderRoot.querySelector(".pick")}
      @list-close=${(e: CustomEvent<string | null>) => ((this._homes = false), e.detail && this.do("home-switch", e.detail))}
    ></h3d-home-list>`;
  }

  // ---- a phone ----

  private head(s: HomeState) {
    const c = this.ctx;
    if (c.roomId) {
      return html`<div class="head"><button class="home plate" @click=${() => this.go("floor", c.plan2d ? c.floorId : null)}>${icon(ICON.back, 20)}<span>${(c.plan2d && c.floors.find((f) => f.id === c.floorId)?.name) || this.t("holo_house")}</span></button></div>`;
    }
    // one bar, not a box for each (#851)
    return html`<div class="head plate">
      ${this.haMenuButton("seek")}<button class="state${s.level === 2 ? " danger" : ""}" aria-haspopup="dialog" aria-expanded=${this.sheet === "now"} @pointerenter=${() => need(loadViewMore)} @click=${() => this.open(this.sheet === "now" ? null : "now")}>
        <i class="dot l${s.level}"></i><span class="words"><b>${s.title}</b>${s.parts.length ? html`<small>${s.parts.map((x) => html`<span>${x}</span>`)}</small>` : nothing}</span>
      </button>
      ${this.outdoors()}
      <button class="seek" aria-haspopup="dialog" aria-expanded=${this.sheet === "find"} aria-label=${this.t("find")} title=${this.t("find")} @click=${() => this.open(this.sheet === "find" ? null : "find")}>${icon(ICON.search, 24)}</button>
    </div>`;
  }

  /** The weather on a phone's first screen, which has no clock: its symbol and the degrees; a tap opens its page (#846). */
  private outdoors() {
    const hass = this.hass!;
    const id = weatherEntity(hass, this.building?.settings?.weather_entity);
    const st = id ? hass.states[id] : undefined;
    if (!id || !st || typeof st.attributes.temperature !== "number") return nothing;
    const temp = `${formatNumber(hass, st.attributes.temperature, 0)}°`;
    return html`<button class="sky" aria-haspopup="dialog" aria-label="${this.t("wx_label")}, ${temp}" title=${this.t("wx_label")} @click=${() => (this.open(null), openWeather(this, id))}><span aria-hidden="true">${weatherMark(st.state, nightAt(hass))}</span><b>${temp}</b></button>`;
  }

  private tabs() {
    const c = this.ctx;
    const s = this.sheet;
    const at: Tab = c.camerasOn ? "cameras" : s === "rooms" ? "rooms" : s === "more" || (s && this.parent) ? "more" : "house";
    // one is active; a tap closes the page that is open and opens its own; the active one leads home
    const tap = (id: Tab) => () => {
      if (id === at || id === "house") {
        this.open(null);
        this.do("home");
      } else if (id === "cameras") {
        this.open(null);
        this.do("cameras", "1");
      } else this.open(id);
    };
    const tab = (id: Tab, sign: TemplateResult, label: string, mark: unknown = nothing) =>
      html`<button data-goes class="tab" data-id=${id} aria-current=${id === at ? "page" : nothing} @pointerenter=${() => need(loadViewMore)} @click=${() => ((this._homes = false), tap(id)())}>${icon(sign, 24)}<span>${label}</span>${mark}</button>`;
    return html`<nav class="tabs" aria-label="Home 3D">
      ${tab("house", ICON.house, this.t("holo_house"))} ${tab("rooms", ICON.rooms, this.t("nav_rooms"))} ${c.cameras ? tab("cameras", ICON.camera, this.t("cameras_short")) : nothing}
      ${this.homeButton("tab", 24)}
      ${tab("more", ICON.more, this.t("nav_more"), c.notices ? html`<i class="dot l1"></i>` : nothing)}
    </nav>`;
  }

  /** What a tile leads to: a page here, or what the panel and the view do. */
  private deed(d: TileDeed | { what: string; value: string | null }): void {
    if (d.what === "lights" || d.what === "night" || d.what === "covers" || d.what === "now") return this.open(d.what);
    if (d.what === "button") return this.runOwn(d.value!);
    if (d.what === "info") return openMoreInfo(this, d.value!);
    if (d.what === "run") {
      const [call, id] = d.value!.split("|") as [string, string];
      const [domain, service] = call.split(".") as [string, string];
      return callServiceSafe(this.hass!, domain, service, { entity_id: id }, (error) => this.t("service_failed", { error }));
    }
    this.go(d.what, d.value);
  }

  /** One of the plan's own buttons. */
  private runOwn(id: string): void {
    const btn = this.building?.settings.buttons?.find((x) => x.id === id);
    if (btn && this.hass) runButton(this.hass, this, btn, (error) => this.t("service_failed", { error }));
  }

  // ---- a wider screen ----

  private wideLine(s: HomeState, info: BarInfo | undefined, lit: LitRoom[]) {
    const c = this.ctx;
    const level = barLevel(c);
    if (level !== "house" && !this._column) return this.placeLine();
    const values = (info?.energy ?? []).filter((i) => i.cls === "total" || i.cls === "solar" || i.cls === "battery").slice(0, 3);
    const guarded = this.guarded();
    const on = lit.flatMap((r) => r.on);
    const free = on.filter((id) => !guarded.has(id));
    const undo = this.undo.at === "all";
    // the row above has the same button, when its first tiles are the lights
    const twice = this.shelf && (this.building?.settings.home_tiles ?? ["lights"]).slice(0, 3).some((e) => e === "lights" || e === "auto");
    const lights = on.length ? this.t(on.length === 1 ? "now_lights_one" : "now_lights", { n: on.length }) : "";
    return html`<div class="line plate">
      ${this.haMenuButton("ghost")}${this.homeButton("word")}
      <button data-goes class="say${s.level === 2 ? " danger" : ""}" aria-haspopup="dialog" aria-expanded=${this.sheet === "now"} @pointerenter=${() => need(loadViewMore)} @click=${() => this.open(this.sheet === "now" ? null : "now")}>
        <i class="dot l${s.level}"></i><span class="text"><b>${s.title}</b>${[s.level ? "" : lights, ...s.parts].filter(Boolean).map((x) => html`<span>${x}</span>`)}</span>
      </button>
      ${values.length
        ? html`<button data-goes class="vals" aria-haspopup=${info?.flow ? nothing : "dialog"} aria-label=${[values.map((i) => `${i.label} ${i.value}`).join(", "), info?.flow ? this.t("flows") : ""].filter(Boolean).join(". ")} @click=${() => this.go("energy")}>
            ${values.map((i) => html`<span class="val ${i.cls}">${icon(valueIcon(i.cls), 18)}${i.cls === "battery" ? i.value.split(" · ").at(-1) : i.value}</span>`)}
          </button>`
        : nothing}
      ${undo
        ? html`<button class="word undo" @click=${() => this.undo.undo()}>${this.t("undo")}</button>`
        : free.length && !twice
          ? html`<button class="word" @click=${() => this.undo.switch(this.hass!, "all", free, "off")}>${this.t("home_all_lights_off")}</button>`
          : nothing}
      ${c.cameras ? html`<button data-goes class="word pic" aria-pressed=${c.camerasOn} aria-label=${this.t("cameras_short")} @click=${() => this.go("cameras")}>${icon(ICON.camera)}<span>${this.t("cameras_short")}</span></button>` : nothing}
      ${this._column ? nothing : html`<button data-goes class="ghost" aria-label=${this.t("find")} title=${this.t("find")} aria-haspopup="dialog" @click=${() => this.open(this.sheet === "find" ? null : "find")}>${icon(ICON.search)}</button>`}
      ${info?.mic ? html`<button data-goes class="ghost" aria-label=${this.t("voice_button")} title=${this.t("voice_button")} @click=${() => this.do("mic")}>${icon(ICON.mic)}</button>` : nothing}
      ${this.moreButton()}
    </div>`;
  }

  /** Home Assistant's menu, where it is out of sight by itself: one tap away (#848). */
  private haMenuButton(look: string) {
    const { haMenu, haButton } = this.ctx;
    return haMenu && haButton !== false ? html`<button data-goes class="${look} ha" aria-label="Home Assistant" title="Home Assistant" @click=${() => this.do("ha-menu")}>${icon(ICON.menu, 24)}</button>` : nothing;
  }

  private moreButton() {
    return html`<button data-goes class="ghost more" aria-haspopup="dialog" aria-expanded=${this.sheet === "more"} aria-label=${this.t("nav_more")} title=${this.t("nav_more")} @pointerenter=${() => need(loadViewMore)} @click=${() => this.open(this.sheet === "more" || (this.sheet && this.parent) ? null : "more")}>
      ${icon(ICON.more)}${this.ctx.notices ? html`<i class="count">${this.ctx.notices}</i>` : nothing}
    </button>`;
  }

  /** A floor or a room is open: the way back, the rooms of this floor, all rooms. */
  private placeLine() {
    const c = this.ctx;
    const r = barRows(c);
    const used = this.building ? usedRooms(this.hass!, this.building) : null;
    const rooms = r.rooms.filter((x) => x.id === c.roomId || !used?.size || used.has(x.id));
    const group = c.groups.find((g) => g.rooms.some((x) => x.id === r.rooms[0]?.id));
    return html`<div class="line place plate">
      ${this.haMenuButton("ghost")}${this.homeButton("word")}
      ${c.plan2d
        ? c.roomId && c.floorId
          ? html`<button data-goes class="word home" @click=${() => this.go("floor", c.floorId)}>${icon(ICON.back, 20)}<span>${c.floors.find((f) => f.id === c.floorId)?.name}</span></button>`
          : nothing
        : html`<button data-goes class="word home" @click=${() => this.go("floor", null)}>${icon(ICON.back, 20)}<span>${this.t("holo_house")}</span></button>`}
      ${r.rooms.length ? html`<h3d-chip-row data-goes .items=${this.sameRooms(rooms)} .value=${c.roomId} .label=${this.t("rooms")} @chip-pick=${(e: CustomEvent<string>) => this.go("room", `${group?.id}|${e.detail}`)}></h3d-chip-row>` : html`<span class="gap"></span>`}
      ${c.timeTravel ? nothing : html`<button data-goes class="word all" aria-haspopup="dialog" aria-expanded=${this.sheet === "rooms"} @click=${() => this.open(this.sheet === "rooms" ? null : "rooms")}>${this.t("home_all_rooms")}</button>`}
      ${this.moreButton()}
    </div>`;
  }

  private roomsMemo: { id: string; name: string }[] = [];
  /** The same list while nothing changed: the row keeps its place. */
  private sameRooms(rooms: { id: string; name: string }[]): { id: string; name: string }[] {
    const was = this.roomsMemo;
    return was.length === rooms.length && was.every((x, i) => x.id === rooms[i]!.id && x.name === rooms[i]!.name) ? was : (this.roomsMemo = rooms);
  }

  private early: ReturnType<typeof setTimeout> | undefined;
  private guardedMemo: { b: Building; entities: unknown; ids: Set<string> } | null = null;
  /** Devices that ask before they switch: no button for many of them touches these. */
  private guarded(): ReadonlySet<string> {
    const b = this.building;
    if (!b || !this.hass) return new Set();
    if (this.guardedMemo?.b !== b || this.guardedMemo.entities !== this.hass.entities) this.guardedMemo = { b, entities: this.hass.entities, ids: confirmEntities(this.hass, b.floors, b.settings?.roof?.windows) };
    return withRoomAsks(this.guardedMemo.ids, this.hass, b);
  }

  private sheetOf(info: BarInfo | undefined, input: NowInput | null, s: HomeState, rooms: RoomTile[], lit: LitRoom[], warn: ReadonlySet<string>) {
    need(loadViewMore);
    return html`<h3d-view-more
      class="sheet ${this.sheet} ${this._phone ? "phone" : ""}"
      .hass=${this.hass}
      .building=${this.building}
      .ctx=${this.ctx}
      .info=${info ?? null}
      .state=${s}
      .input=${input}
      .rooms=${rooms}
      .lit=${lit}
      .guarded=${this.guarded()}
      .warn=${warn}
      .slotAt=${this.slotAt}
      .sheet=${this.sheet}
      .parent=${this.parent}
      .phone=${this._phone}
      .column=${this._column}
      .typing=${this.typing}
      @more-sheet=${(e: CustomEvent<BarSheet>) => this.open(e.detail, !e.detail)}
      @more-deed=${(e: CustomEvent<TileDeed>) => this.deed(e.detail)}
      @more-tile=${(e: CustomEvent<number | null>) => this.changeTile(e.detail)}
      @more-go=${(e: CustomEvent<NowTarget>) => (this.open(null), this.view()?.showNow(e.detail))}
      ><slot name="home" slot="home"></slot
    ></h3d-view-more>`;
  }

  /** The row of tiles above the line: not on a phone, which has its own place for them. */
  private get shelf(): boolean {
    const c = this.ctx;
    return !!c.tilesOn && !this._phone && !this._short && !this.bare && !c.roomId && !c.camerasOn && !c.timeTravel;
  }

  /** The tiles of the first screen: four at a phone's thumb, or one row above the line. */
  private tiles(info: BarInfo | undefined, rooms: RoomTile[], lit: LitRoom[], floorId: string | null, row = false) {
    need(loadHomeTiles);
    return html`<h3d-home-tiles
      class="thumb ${row ? "shelf" : ""} ${this.sheet === "tile" ? "beside" : ""}"
      ?row=${row}
      .hass=${this.hass}
      .building=${this.building}
      .rooms=${rooms}
      .lit=${lit}
      .energy=${info?.energy ?? []}
      .guarded=${this.guarded()}
      .chips=${info?.chips ?? []}
      .floorId=${floorId}
      .canEdit=${this.ctx.canEdit}
      .ctx=${this.ctx}
      .info=${info ?? null}
      @tile-do=${(e: CustomEvent<TileDeed>) => this.deed(e.detail)}
      @tile-change=${(e: CustomEvent<number | null>) => this.changeTile(e.detail)}
    ></h3d-home-tiles>`;
  }

  protected render() {
    const hass = this.hass;
    const b = this.building;
    const c = this.ctx;
    if (!hass || !c) return nothing;
    const info = this.view()?.barInfo();
    // walking has its own controls; nothing else asks for a finger then
    if (info?.walking) return nothing;
    if (this.sheet === "check") {
      need(loadViewMore);
      return html`<h3d-now-list
        class="check"
        mode="check"
        .stops=${this.stops}
        .labels=${nowLabels(hass)}
        @now-mode=${(e: CustomEvent<NowMode>) => this.open(e.detail === "page" ? "now" : null)}
        @now-go=${(e: CustomEvent<NowTarget>) => this.view()?.showNow(e.detail)}
        @now-act=${(e: CustomEvent<NowAction>) => nowAct(this.hass, e.detail)}
      ></h3d-now-list>`;
    }
    if (this.bare && !this._phone && !this.sheet) return nothing;
    const input = this.view()?.nowInput() ?? null;
    const items = input ? nowItems(input, nowWords(hass)) : [];
    const s = this.state(input, info, items);
    const warn = new Set(items.filter((it) => it.level).flatMap((it) => it.targets.flatMap((x) => x.roomId ?? [])));
    const rooms = b?.floors ? roomTiles(hass, b, null) : [];
    const lit = b?.floors ? litRooms(hass, b, rooms) : [];
    const sheet = this.sheet ? this.sheetOf(info, input, s, rooms, lit, warn) : nothing;
    const house = !c.floorId && !c.roomId;
    if (this._phone) {
      // time travel has the whole screen: its own bar at the foot, and the floors
      if (c.timeTravel) return html`${c.roomId ? this.head(s) : this.lift()}`;
      const rows = !this.bare && !c.camerasOn;
      return html`${rows ? this.head(s) : nothing} ${rows && !c.roomId ? this.lift() : nothing}
        ${rows && !c.roomId
          ? this.tiles(info, rooms, lit, c.floors.length > 1 && !c.planOfHouse ? c.floorId : null)
          : nothing}
        ${this.sheet || this._homes ? html`<div class="veil"></div>` : nothing} ${sheet} ${this.homeList()} ${this.tabs()}`;
    }
    if (this._column) need(loadRoomColumn);
    // a larger screen has the house's tiles above its line, where this device wants them (#863)
    return html`${this._column
        ? html`<h3d-room-column
            .hass=${hass}
            .building=${b}
            .ctx=${c}
            .tiles=${rooms}
            .lit=${lit}
            .warn=${warn}
            @column-find=${() => this.open("find")}
            @column-go=${(e: CustomEvent<{ what: string; value: string | null }>) => this.go(e.detail.what, e.detail.value)}
          ></h3d-room-column>`
        : nothing}
      ${this.shelf ? this.tiles(info, rooms, lit, null, true) : nothing}
      ${c.timeTravel ? (house ? nothing : this._column ? nothing : this.placeLine()) : this.wideLine(s, info, lit)} ${this.homeList()} ${sheet}`;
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
        font-size: 0.9375rem;
        color: var(--fp3d-text);
        --hover: color-mix(in srgb, var(--fp3d-text) 9%, transparent);
        --soft: color-mix(in srgb, var(--fp3d-text) 8%, transparent);
      }
      /* the open list of floors lies over a camera's small picture (#918) */
      :host(:is([floors-open], [homes-open])) {
        z-index: 31;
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
        outline: 3px solid var(--fp3d-accent);
        outline-offset: -3px;
      }
      svg {
        flex: none;
        display: block;
      }
      .plate {
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
        pointer-events: auto;
      }
      .dot {
        flex: none;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: var(--fp3d-success, #4ade80);
      }
      .dot.l1 {
        background: var(--fp3d-warm, #ffb547);
      }
      .dot.l2 {
        background: var(--fp3d-danger);
      }
      /* water, smoke, gas: the whole card says it, not a dot alone */
      .danger,
      .danger:hover {
        background: color-mix(in srgb, var(--fp3d-danger) 66%, #2a0008);
        color: #fff;
      }
      .danger .dot.l2 {
        background: #fff;
      }
      .danger :is(.text, b, small, span) {
        color: inherit;
      }
      .count {
        min-width: 20px;
        padding: 0 6px;
        box-sizing: border-box;
        border-radius: 10px;
        background: #ffb547;
        color: #1a1204;
        font: 700 12px/20px var(--fp3d-font);
        text-align: center;
      }

      /* ---- the lift: the floors at the thumb ---- */
      .lift {
        position: absolute;
        inset-inline-end: 12px;
        top: 50%;
        translate: 0 -50%;
        display: grid;
        gap: 6px;
        /* as wide as its longest name, within bounds */
        width: max-content;
        min-width: 84px;
        max-width: 136px;
        box-sizing: border-box;
      }
      /* a device's sheet or the styles are open (panel.ts) */
      :host([under-sheet]) :is(.lift, h3d-home-tiles),
      :host([looking]) .lift {
        display: none;
      }
      @media (max-width: 380px) {
        /* no room for the tiles below a camera's line */
        :host([looking]) h3d-home-tiles {
          display: none;
        }
      }
      /* each floor a button of its own, no box around them (#840) */
      .lift button {
        min-height: 54px;
        padding: 4px 8px;
        pointer-events: auto;
        background: var(--fp3d-chrome-solid);
        border-radius: 16px;
        font-size: min(0.9375rem, 20px);
        line-height: 1.15;
        font-weight: 600;
        overflow: hidden;
      }
      .lift span {
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        overflow-wrap: break-word;
        text-align: center;
      }
      .lift button[aria-pressed="true"] {
        background: var(--fp3d-accent);
        color: var(--fp3d-accent-text);
      }
      .lift button[aria-pressed="true"]:focus-visible {
        outline-color: var(--fp3d-text);
      }

      /* ---- a wider screen: one line at the foot ---- */
      .line {
        position: absolute;
        bottom: calc(var(--vb-foot, 14px) + var(--fp3d-tt-h, 0px));
        inset-inline: 12px;
        height: var(--vb-line, 64px);
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px;
        border-radius: 20px;
        /* what stands in it goes by its own width: the rooms at the left and Home Assistant's menu take theirs first */
        container: line / inline-size;
      }
      /* the tiles above it (#863) */
      .shelf {
        position: absolute;
        bottom: calc(var(--vb-h, 78px) + 8px);
        inset-inline: 12px;
      }
      :host([column]) :is(.line, .shelf) {
        inset-inline-start: calc(var(--vb-column, 0px) + 12px);
      }
      /* a computer shows the row beside the page that changes it */
      :host([column]) .shelf.beside {
        inset-inline-end: calc(var(--vb-panel, 414px) + 12px);
      }
      /* on a large screen the room's panel stands beside this row, so the row leaves its place free from the start; on a
         smaller one (an opened foldable, a small tablet) the panel stands on it and the row has the whole width (#819) */
      @container fp3d (min-width: 1101px) or (max-height: 500px) {
        .place {
          inset-inline-end: calc(var(--vb-panel, 374px) + 12px);
        }
      }
      .say {
        flex: 1;
        min-width: 0;
        height: 100%;
        display: flex;
        align-items: center;
        gap: 14px;
        padding: 0 14px;
        border-radius: 15px;
        text-align: start;
      }
      .text {
        flex: 1;
        min-width: 0;
        color: var(--fp3d-muted);
      }
      /* whole parts only: what does not fit goes to a second line that nobody sees */
      .text,
      .words small {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        line-height: 1.4;
        height: 1.4em;
        overflow: hidden;
      }
      .text > *,
      .words small span {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: pre;
      }
      .text b {
        color: var(--fp3d-text);
        font-size: 1.0625rem;
        font-weight: 700;
        margin-inline-end: 4px;
      }
      .text span::before,
      .words small span + span::before {
        content: " · ";
      }
      .vals {
        height: 100%;
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 0 14px;
        border-radius: 15px;
      }
      .val {
        display: inline-flex;
        align-items: center;
        gap: 6px;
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
      .word,
      .ghost {
        flex: none;
        height: 100%;
        border-radius: 15px;
        font-weight: 650;
        white-space: nowrap;
      }
      .word {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 18px;
        background: var(--soft);
      }
      /* the home switcher: the sign and as much of the name as there is room for */
      .word.pick {
        flex: 0 1 auto;
        min-width: 52px;
        max-width: 15em;
        padding: 0 14px;
      }
      .word.pick span {
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .word.undo {
        box-shadow: inset 0 0 0 2px var(--fp3d-accent);
      }
      .word.pic svg {
        display: none;
      }
      .word[aria-pressed="true"] {
        background: var(--fp3d-accent);
        color: var(--fp3d-accent-text);
      }
      .ghost {
        position: relative;
        min-width: 52px;
        display: grid;
        place-items: center;
      }
      .ghost .count {
        position: absolute;
        top: 2px;
        inset-inline-end: 2px;
      }
      .home {
        padding-inline-start: 12px;
      }
      .place h3d-chip-row,
      .gap {
        flex: 1;
        min-width: 0;
        --vb-row: calc(var(--vb-line, 64px) - 12px);
      }
      :host(:dir(rtl)) .home svg {
        scale: -1 1;
      }
      h3d-room-column {
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        width: var(--vb-column, 290px);
        pointer-events: auto;
      }
      @media (hover: hover) {
        .say:hover,
        .vals:hover,
        .ghost:hover,
        .lift button:not([aria-pressed="true"]):hover {
          background: var(--hover);
        }
        .word:not([aria-pressed="true"]):hover {
          background: color-mix(in srgb, var(--fp3d-text) 14%, transparent);
        }
      }
      @container line (max-width: 960px) {
        .word.pick {
          max-width: 9.5em;
        }
        .place .pick span {
          display: none;
        }
        .word.pic svg {
          display: block;
        }
        .word.pic span,
        .val.solar {
          display: none;
        }
      }
      /* the sentence comes first: the house's power alone beside it, then none */
      @container line (max-width: 860px) {
        .val.total ~ .val {
          display: none;
        }
      }
      @container line (max-width: 720px) {
        .pick ~ .vals {
          display: none;
        }
      }
      @container line (max-width: 560px) {
        .vals {
          display: none;
        }
      }

      /* ---- what opens: at the right, where a room's panel is, so the house stays in sight ---- */
      .sheet {
        position: absolute;
        z-index: 2;
        inset-inline-end: 14px;
        bottom: calc(var(--vb-h, 90px) + var(--fp3d-tt-h, 0px) + 12px);
        width: min(400px, calc(100% - 28px));
        /* one place and one height for every page: nothing jumps from one to the next (#824) */
        --sheet-max: calc(100% - var(--vb-h, 90px) - var(--fp3d-tt-h, 0px) - 26px);
        height: min(640px, var(--sheet-max));
        max-height: var(--sheet-max);
        pointer-events: auto;
      }
      /* the answers stand beside the field one typed in */
      :host([column]) .sheet.find {
        inset-inline: calc(var(--vb-column, 0px) + 12px) auto;
        top: 12px;
        bottom: auto;
        height: auto;
      }
      .check {
        position: absolute;
        left: 50%;
        translate: -50% 0;
        bottom: calc(var(--vb-foot, 14px) + var(--fp3d-tt-h, 0px));
        width: min(520px, calc(100% - 24px));
        pointer-events: auto;
      }
      .veil {
        position: absolute;
        inset: 0;
        background: rgba(2, 6, 14, 0.55);
        pointer-events: auto;
      }
      /* a phone held sideways: the sheet takes the height there is */
      @media ${unsafeCSS(SHORT_MEDIA)} {
        .lift {
          top: 8px;
          bottom: calc(var(--vb-h, 70px) + 8px);
          translate: none;
          overflow-y: auto;
          align-content: center;
        }
        .lift button {
          min-height: 44px;
        }
        .sheet {
          bottom: 8px;
          --sheet-max: calc(100% - 16px);
        }
      }

      /* ---- a phone ---- */
      @media ${unsafeCSS(PHONE_MEDIA)} {
        .head {
          position: absolute;
          top: calc(14px + var(--fp3d-safe-t, env(safe-area-inset-top, 0px)));
          inset-inline: 12px;
          display: flex;
        }
        .head.plate {
          border-radius: 22px;
        }
        .state {
          flex: 1;
          min-width: 0;
          min-height: 60px;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 8px 8px 8px 16px;
          border-radius: 22px;
          text-align: start;
        }
        .words {
          flex: 1;
          min-width: 0;
          display: grid;
          gap: 1px;
        }
        .words b {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          unicode-bidi: plaintext;
        }
        .words b {
          font-size: 1.1875rem;
          line-height: 1.25;
          font-weight: 700;
        }
        @media (max-width: 374px) {
          .words b {
            font-size: 1.0625rem;
          }
        }
        .words small {
          font-size: 0.875rem;
          color: var(--fp3d-muted);
        }
        .sky {
          flex: none;
          min-width: 52px;
          padding: 0 6px;
          display: flex;
          align-items: center;
          gap: 6px;
          border-radius: 22px;
          font-size: 1.375rem;
          line-height: 1.2;
        }
        .sky b {
          font-size: 1.0625rem;
          font-variant-numeric: tabular-nums;
        }
        .seek {
          flex: none;
          width: 52px;
          min-height: 60px;
          display: grid;
          place-items: center;
          border-radius: 22px;
        }
        .seek.ha + .state {
          padding-inline-start: 6px;
        }
        /* very large text on a small phone: the state is whole, the weather its degrees alone (rem: the reader's size) */
        .head {
          container-type: inline-size;
        }
        @container (max-width: 15rem) {
          .sky span {
            display: none;
          }
          .sky b,
          .words b {
            font-size: 21px;
          }
          .words small {
            font-size: 18px;
          }
        }
        .home {
          display: flex;
          align-items: center;
          gap: 4px;
          min-height: 52px;
          padding: 0 20px 0 12px;
          border-radius: 18px;
          font-size: 1.0625rem;
          font-weight: 700;
        }
        .lift {
          /* right above the tiles, at the thumb, and never higher than the first row (--vb-top, --vb-below: panel.ts) */
          --below: calc(var(--vb-below, calc(230px + var(--vb-h, 80px))) + 10px);
          top: auto;
          bottom: var(--below);
          translate: none;
          min-width: 88px;
          /* "Kellergeschoss" in one piece */
          max-width: 132px;
          max-height: calc(100% - max(84px + var(--fp3d-safe-t, 0px), var(--vb-top, 0px) + 10px) - var(--below));
          overflow-y: auto;
          scrollbar-width: none;
        }
        .lift.one {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
          min-height: 44px;
          padding: 4px 14px 4px 12px;
          border-radius: 22px;
          background: var(--fp3d-chrome-solid);
          box-shadow: var(--fp3d-shadow);
          font-size: min(0.875rem, 18px);
          font-weight: 600;
        }
        .lift.one svg {
          color: var(--fp3d-muted);
        }
        nav.lift {
          animation: floors 0.16s ease-out;
        }
        @keyframes floors {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          nav.lift {
            animation: none;
          }
        }
        .lift button {
          min-height: 50px;
          font-size: min(0.875rem, 18px);
        }
        .lift.tight button {
          min-height: 44px;
        }
        .thumb {
          position: absolute;
          inset-inline: 12px;
          bottom: calc(var(--vb-h, 80px) + 12px);
        }
        .tabs {
          position: absolute;
          z-index: 3;
          inset-inline: 0;
          bottom: 0;
          display: flex;
          padding: 0 6px var(--fp3d-safe-b, env(safe-area-inset-bottom, 0px));
          background: var(--fp3d-chrome-solid);
          border-top: 1px solid var(--fp3d-line);
          pointer-events: auto;
        }
        .tab {
          position: relative;
          flex: 1 1 0;
          min-width: 0;
          height: var(--vb-line, 80px);
          display: grid;
          justify-items: center;
          align-content: center;
          gap: 4px;
          font-size: min(0.8125rem, 19px);
          line-height: 1.2;
          font-weight: 600;
          color: var(--fp3d-text);
          border-radius: 16px;
        }
        .tab span {
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .tab[aria-current] {
          color: var(--fp3d-accent);
        }
        .tab .dot {
          position: absolute;
          top: 14px;
          left: calc(50% + 12px);
          box-shadow: 0 0 0 2px var(--fp3d-chrome-solid);
        }
        .sheet {
          inset-inline: 0;
          width: 100%;
          bottom: var(--vb-h, 80px);
          --sheet-max: calc(100% - var(--vb-h, 80px) - 14px - var(--fp3d-safe-t, env(safe-area-inset-top, 0px)));
          height: auto;
        }
        /* the search keeps its place while the list grows and shrinks */
        .sheet:is(.find, .rooms) {
          height: var(--sheet-max);
        }
        .check {
          left: 8px;
          translate: none;
          width: calc(100% - 16px);
          bottom: calc(8px + var(--fp3d-safe-b, env(safe-area-inset-bottom, 0px)));
        }
      }
      @media ${unsafeCSS(PHONE_MEDIA)} and (max-height: 700px) {
        .head > * {
          min-height: 58px;
        }
        .lift button,
        .lift.tight button {
          min-height: 44px;
        }
      }
    `,
  ];
}

defineElement("h3d-view-bar", Fp3dViewBar);
