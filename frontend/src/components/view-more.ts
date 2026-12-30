// The pages that open over the 3D view (#754, #813): "More" as a short list and what lies behind it (the views, what shows, the
// floating cards, the blinds, changing the house), all rooms, the search, "What's going on?", and the three pages of the first screen
// (home-pages.ts). One dialog for every screen: a phone has it as a sheet above the tab bar, a wide screen at the right, where
// a room's panel stands. A chunk of its own (load-parts.ts), loaded when it is first opened or pointed at. view-bar.ts owns
// it: this element asks for another page (more-sheet) or for a deed (bar-do).

import { css, html, LitElement, nothing, unsafeCSS, type PropertyValues, type TemplateResult } from "lit";
import { PULL_BAR, SheetPull } from "../sheet-pull.ts";
import { defineElement } from "../define.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { favoriteCall } from "../devices.ts";
import type { Building } from "../model.ts";
import { cleanName } from "../names.ts";
import { nowAct, nowLabels, nowWords } from "../now-words.ts";
import { nowItems, type NowAction, type NowInput, type NowTarget } from "../now.ts";
import type { RoomTile } from "../room-tiles.ts";
import type { TileDeed } from "../home-tiles.ts";
import type { TilesSave } from "./tile-editor.ts";
import { favouriteRefs, ownNight } from "../own-buttons.ts";
import { nightPlan, type NightPlan } from "../home-night.ts";
import type { HomeState } from "../home-state.ts";
import type { LitRoom } from "../lights-once.ts";
import { isLive, roomRows, type RoomRow } from "../room-rows.ts";
import type { SearchItem } from "../search.ts";
import "./search-results.ts";
import type { Fp3dResults, SearchCommand } from "./search-results.ts";
import { controls, tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { need } from "../lazy-part.ts";
import { devicePrefs } from "../device-prefs.ts";
import { partsById, runPart, viewParts, type ViewParts } from "../view-parts.ts";
import { loadRecentChanges, loadTileEditor, loadViewPanel } from "../load-parts.ts";
import type { SavedView } from "../saved-views.ts";
import { offerUndo, switchUndo } from "../undo-bar.ts";
import { meshAllowed } from "../mesh-pref.ts";
import { styleName } from "../style-names.ts";
import { coverFloors, coversCss, coversList, moveCovers } from "./covers-list.ts";
import type { NowMode } from "./now-list.ts";
import "./now-list.ts";
import type { BarContext, BarInfo, BarSheet } from "./view-bar.ts";
import { favsPage, lightsPage, nightPage, pagesCss, type NightPart } from "./home-pages.ts";
import { cardWhenRow, menuCss, menuRow, menuSwitch } from "./menu-css.ts";
import { sheetCss } from "./sheet-css.ts";
import { savedViewsCss, savedViewsPart } from "./saved-views-page.ts";
import { UndoSpot } from "./undo-spot.ts";
import { ICON, icon } from "./view-icons.ts";

/** The styles that come with Home 3D: the search finds them by name. */
const LOOKS = ["neon", "day", "realistic", "blueprint"] as const;

interface Command {
  id: string;
  icon: TemplateResult;
  label: string;
  run: () => void;
}

/** What was typed finds a command by the start of any of its words: "sha" finds Share, "tag" the look "Tag". */
export function commandHit(label: string, typed: string): boolean {
  const l = label.toLocaleLowerCase();
  return l.startsWith(typed) || l.split(/[\s–-]+/).some((w) => w.startsWith(typed));
}

export class Fp3dViewMore extends LitElement {
  static properties = {
    hass: { attribute: false },
    building: { attribute: false },
    ctx: { attribute: false },
    info: { attribute: false },
    state: { attribute: false },
    input: { attribute: false },
    sheet: { attribute: false },
    phone: { attribute: false },
    column: { attribute: false },
    typing: { attribute: false },
    rooms: { attribute: false },
    lit: { attribute: false },
    guarded: { attribute: false },
    warn: { attribute: false },
    slotAt: { attribute: false },
    parent: { attribute: false },
    _nightOff: { state: true },
    _armed: { state: true },
    _q: { state: true },
    _others: { state: true },
    _edit: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare building: Building | null;
  declare ctx: BarContext;
  declare info: BarInfo | null;
  declare state: HomeState;
  declare input: NowInput | null;
  declare sheet: BarSheet;
  declare phone: boolean;
  /** The rooms stand beside the panel already: the empty search shows the favourites. */
  declare column: boolean;
  /** Opened with a key: the field takes the focus on a touch screen too. */
  declare typing: boolean;
  declare rooms: RoomTile[];
  declare lit: LitRoom[];
  declare guarded: ReadonlySet<string>;
  /** The rooms that ask for a look now. */
  declare warn: ReadonlySet<string>;
  /** The tile that is to be changed (its number); null: all of them are shown. */
  declare slotAt: number | null;
  /** The page this one was reached from: an arrow leads back. */
  declare parent: BarSheet;
  /** What "Good night" leaves on, as chosen on its page. */
  private declare _nightOff: ReadonlySet<NightPart>;
  /** The favourite that asked "Tap again". */
  private declare _armed: string | null;
  private declare _q: string;
  private declare _others: boolean;
  /** The saved views are being named and ordered. */
  private declare _edit: boolean;
  /** The rooms of "On now" as the page opened: a lamp that goes off does not move the rows under a finger. */
  private nowAt: string[] | null = null;
  private readonly undo = new UndoSpot(this);
  /** The rooms that had a light on since the page opened. */
  private seen = new Set<string>();

  constructor() {
    super();
    this.building = null;
    this.info = null;
    this.input = null;
    this.state = { title: "", detail: "", parts: [], level: 0 };
    this.rooms = [];
    this.lit = [];
    this.guarded = new Set();
    this.slotAt = null;
    this.parent = null;
    this._armed = null;
    this._nightOff = new Set();
    this.sheet = "more";
    this.phone = false;
    this.column = false;
    this.typing = false;
    this._q = "";
    this._others = false;
    this._edit = false;
    this.warn = new Set();
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private do(what: string, value: string | null = null): void {
    this.dispatchEvent(new CustomEvent("bar-do", { detail: { what, value }, bubbles: true, composed: true }));
  }

  private show(sheet: BarSheet): void {
    this.dispatchEvent(new CustomEvent("more-sheet", { detail: sheet }));
  }

  /** Closes the panel and does it. */
  private run(what: string, value: string | null = null): void {
    this.show(null);
    this.do(what, value);
  }

  /** On a phone the panel is pulled down to shut it, and the picture behind it clears on the way. */
  private readonly puller = new SheetPull({
    on: () => this.phone,
    close: () => this.show(null),
    veil: () => (this.getRootNode() as ParentNode).querySelector?.<HTMLElement>(".veil"),
  });

  protected willUpdate(changed: PropertyValues): void {
    if (!changed.has("sheet")) return;
    // the page that takes the place of another is not lower than it, so nothing jumps under the finger (#824)
    const was = changed.get("sheet") as BarSheet | undefined;
    const tall = was ? this.offsetHeight : 0;
    this.style.minHeight = tall ? `min(${tall}px, var(--sheet-max, 100%))` : "";
    this._edit = false;
    this._q = "";
    this._nightOff = new Set();
    this._armed = null;
    this.seen = new Set();
    this.nowAt = null;
    this._others = false;
  }

  protected updated(changed: PropertyValues): void {
    this.puller.attach(this.renderRoot.querySelector<HTMLElement>(".panel"));
    if (!changed.has("sheet")) return;
    // the field on a computer, else the panel itself: a phone's keyboard would cover the list under the field
    const typing = this.typing || matchMedia("(hover: hover) and (pointer: fine)").matches;
    const field = typing && this.sheet === "find" ? this.renderRoot.querySelector<HTMLElement>("input") : null;
    (field ?? this.renderRoot.querySelector<HTMLElement>(".panel"))?.focus({ preventScroll: true });
  }

  /** The parts of the view, as the tiles of the first screen have them (view-parts.ts). */
  private parts(): ViewParts {
    return this.hass && this.building ? partsById(viewParts({ hass: this.hass, building: this.building, ctx: this.ctx, info: this.info, prefs: devicePrefs })) : new Map();
  }

  /** Everything one can do from the view, for the search. */
  private commands(): Command[] {
    const c = this.ctx;
    const i = this.info;
    const parts = this.parts();
    // what opens something of the view
    const go = (id: string): Command[] => {
      const p = parts.get(id);
      return p ? [cmd(id, ICON[p.sign], p.name)] : [];
    };
    const cmd = (id: string, sign: TemplateResult, label: string, run = () => this.run(id)): Command => ({ id, icon: sign, label, run });
    return [
      ...go("cameras"),
      ...(i?.central ? [cmd("central", ICON.star, this.t("home_favs"), () => (this.favs().length ? this.show("favs") : this.run("central")))] : []),
      ...(this.lit.length ? [cmd("night", ICON.moon, this.t("home_night"), () => this.show("night")), cmd("lights", ICON.bulb, this.t("home_lights_on"), () => this.show("lights"))] : []),
      ...(this.hasCovers() ? [cmd("covers", ICON.covers, this.t("nav_covers"), () => this.show("covers"))] : []),
      cmd("rooms", ICON.rooms, this.t("home_all_rooms"), () => this.show("rooms")),
      ...go("walk"),
      ...go("tt"),
      ...(c.share ? [cmd("share", ICON.share, this.t("share_btn"))] : []),
      ...(i?.canSave ? [cmd("save-view", ICON.plus, this.t("view_save"))] : []),
      ...go("clean"),
      cmd("shows", ICON.sliders, this.t("view_btn"), () => this.show("shows")),
      ...(c.canEdit ? [cmd("editor", ICON.pencil, this.t("editor_short")), cmd("extensions", ICON.puzzle, this.t("ext_tab")), cmd("tile", ICON.rooms, this.t("home_first_screen"), () => this.tile())] : []),
      ...(c.tablet ? [] : [cmd("settings", ICON.gear, this.t("settings")), cmd("this-device", ICON.phone, this.t(this.phone ? "home_this_phone" : "home_this_screen"))]),
      cmd("recent", ICON.undo, this.t("chg_title"), () => this.show("recent")),
      ...(c.haMenu ? [cmd("ha-menu", ICON.menu, "Home Assistant")] : []),
      ...(c.notices ? [cmd("notices", ICON.bell, this.t("notices"))] : []),
    ];
  }

  /** The page of all tiles. */
  private tile(): void {
    this.dispatchEvent(new CustomEvent("more-tile", { detail: null }));
  }

  /** Escape goes one step back inside a page that has steps of its own. True: it did. */
  stepBack(): boolean {
    return !!this.renderRoot.querySelector<HTMLElement & { up?(): boolean }>("h3d-tile-editor")?.up?.();
  }

  private favs(): string[] {
    return this.hass && this.building ? favouriteRefs(this.hass, this.building) : [];
  }

  private favsBody() {
    const [hass, b] = [this.hass, this.building];
    return hass && b ? favsPage({ hass, building: b, rooms: this.rooms, lit: this.lit, guarded: this.guarded, t: (k, v) => this.t(k, v), armed: this._armed, arm: (r) => (this._armed = r), go: (d) => this.deed(d) }) : nothing;
  }

  private deed(d: TileDeed): void {
    this.dispatchEvent(new CustomEvent("more-deed", { detail: d }));
  }

  private hasCovers(): boolean {
    return !!this.hass && !!this.building && coverFloors(this.hass, this.building).length > 0;
  }

  // ---- More and what lies behind it ----

  private rowOf(sign: TemplateResult, label: string, run: () => void, note = "") {
    return menuRow(sign, label, run, note);
  }

  private more() {
    const c = this.ctx;
    const i = this.info;
    return html`<div class="list">
        ${this.hasCovers() ? this.rowOf(ICON.covers, this.t("nav_covers"), () => this.show("covers")) : nothing}
        ${c.tablet ? nothing : this.rowOf(ICON.sliders, this.t("home_look_of"), () => this.run("styles"), styleName(this.hass, c.look))}
        ${this.rowOf(ICON.layers, this.t("home_views"), () => this.show("views"), this.t(c.plan2d ? "view_2d" : "view_3d"))}
        ${this.favs().length ? this.rowOf(ICON.star, this.t("home_favs"), () => this.show("favs")) : nothing}
        ${i?.central && i.modules ? this.rowOf(ICON.puzzle, this.t("ext_tab"), () => this.run("central")) : nothing}
        ${c.share ? this.rowOf(ICON.share, this.t("share_btn"), () => this.run("share")) : nothing}
        ${c.tablet ? nothing : this.rowOf(ICON.phone, this.t(this.phone ? "home_this_phone" : "home_this_screen"), () => this.run("this-device"))}
        ${this.rowOf(ICON.undo, this.t("chg_title"), () => this.show("recent"))}
        ${c.haMenu && c.haButton === false ? this.rowOf(ICON.menu, "Home Assistant", () => this.run("ha-menu")) : nothing}
        ${c.notices ? this.rowOf(ICON.bell, this.t("notices"), () => this.run("notices"), String(c.notices)) : nothing}
        ${c.canEdit ? html`<div class="last">${this.rowOf(ICON.pencil, this.t("open_editor"), () => this.run("editor"))} ${this.rowOf(ICON.sliders, this.t("home_change_house"), () => this.show("change"))}</div>` : nothing}
      </div>
      <div class="home"><slot name="home">${c.homeName ? html`<small>${c.homeName}</small>` : nothing}</slot></div>
      ${i?.stats ? html`<p class="none">${i.stats}</p>` : nothing}`;
  }

  /** For those who may edit: the tiles, the extensions, the settings (the editor has its row under More itself, #920). */
  private change() {
    return html`<div class="list">
      ${this.rowOf(ICON.rooms, this.t("home_first_screen"), () => this.tile())}
      ${this.rowOf(ICON.puzzle, this.t("ext_tab"), () => this.run("extensions"))} ${this.rowOf(ICON.gear, this.t("settings"), () => this.run("settings"))}
    </div>`;
  }

  private views() {
    const c = this.ctx;
    const i = this.info;
    const parts = this.parts();
    const go = (id: string) => {
      const p = parts.get(id);
      return p ? this.rowOf(ICON[p.sign], p.name, () => this.run(id)) : nothing;
    };
    const flip = (id: string) => {
      const p = parts.get(id);
      return p ? menuSwitch(icon(ICON[p.sign], 22), !!p.on, p.name, () => runPart(p, this, { hass: this.hass!, prefs: devicePrefs })) : nothing;
    };
    const { total, hidden } = c.cards;
    return html`<div class="seg" role="group" aria-label=${this.t("plan_view")}>
        <button aria-pressed=${!c.plan2d} @click=${() => this.do("plan2d", "0")}>${this.t("view_3d")}</button>
        <button aria-pressed=${c.plan2d} @click=${() => this.do("plan2d", "1")}>${this.t("view_2d")}</button>
      </div>
      ${this.building
        ? savedViewsPart({
            building: this.building,
            mayEdit: !!i?.canSave,
            editing: this._edit,
            t: (k, v) => this.t(k, v),
            edit: (on) => (this._edit = on),
            go: (v) => this.goView(v),
            save: () => this.run("save-view"),
            change: (views, start) => this.do("views", JSON.stringify({ views, start })),
          })
        : nothing}
      <div class="list">
        ${go("walk")} ${go("tt")} ${flip("solo")}
        ${total && !c.plan2d
          ? this.rowOf(ICON.card, this.t("holos"), () => this.show("cards"), hidden ? `${total - hidden}/${total}` : "")
          : nothing}
        ${this.rowOf(ICON.sliders, this.t("view_btn"), () => this.show("shows"))} ${go("clean")}
      </div>
      ${this.phone ? html`<p class="none">${this.t("home_hint_hide")}</p>` : nothing}`;
  }

  /** Goes there, and says so: from the same place nothing would move. */
  private goView(v: SavedView): void {
    this.show(null);
    if (this.ctx.plan2d) this.do("plan2d", "0");
    this.do("saved-view", v.id);
    offerUndo({ text: this.t("view_shown", { name: v.name }), from: this });
  }

  /** Which floating cards show on this device (#671): all of them with one switch, then each. */
  private cards() {
    const list = this.info?.cardList ?? [];
    const on = list.filter((c) => c.on).length;
    return html`<div class="list">
      ${menuSwitch(icon(ICON.card, 22), on > 0, this.t("cards_all"), () => this.do("cards-all", on ? "0" : "1"))}
      <p class="hint">${this.t(this.phone ? "cards_when_phone" : "cards_when_hint")}</p>
      <div class="last">${list.map((c) => cardWhenRow(c, (k) => this.t(k), (when) => this.do("card", `${when ?? "auto"}|${c.key}`)))}</div>
    </div>`;
  }

  /** What the 3D view draws (view-panel.ts, a chunk of its own). */
  private shows(b: Building) {
    need(loadViewPanel);
    const c = this.ctx;
    const context = { floors: b.floors.length, floorOpen: !!c.floorId, roof: b.settings.roof.type !== "none", plan2d: c.plan2d, kiosk: c.tablet, vacuums: !!b.settings.vacuum_maps?.length, haMenu: c.haMenu, admin: meshAllowed(this.hass) };
    return html`<h3d-view-panel .hass=${this.hass} .context=${context}></h3d-view-panel>`;
  }

  /** The rooms where something is on, then every room by floor with its lights and its temperature. */
  private roomList() {
    const c = this.ctx;
    const b = this.building;
    if (!b) return nothing;
    const list = roomRows(this.hass!, b, c.groups, this.rooms, this.lit, c.roomId, this.warn);
    const all = list.floors.flatMap((g) => g.rooms);
    this.nowAt ??= list.now.map((r) => r.id);
    const now = this.nowAt.flatMap((id) => all.find((r) => r.id === id) ?? []);
    const tile = (r: RoomRow) => {
      const says = [
        r.on ? this.t(r.on === 1 ? "now_lights_one" : "now_lights", { n: r.on }) : "",
        r.open ? this.t("home_n_open", { n: r.open }) : "",
        r.playing && !r.on ? this.t("home_playing") : "",
      ].filter(Boolean);
      return html`<button class="tile ${isLive(r) ? "live" : ""}" aria-current=${r.id === c.roomId ? "true" : nothing} @click=${() => this.run("room", `${r.floorId}|${r.id}`)}>
        <b>${r.name}</b><small>${says.length ? html`<em>${says.join(" · ")}</em>` : nothing}${says.length && r.temp ? " · " : nothing}${r.temp}</small>
      </button>`;
    };
    const part = (name: string, rooms: RoomRow[]) => html`<section>${name ? html`<h3>${name}</h3>` : nothing}<div class="tiles">${rooms.map(tile)}</div></section>`;
    return html`${now.length && all.length > 6 ? part(this.t("home_on_now"), now) : nothing}
      ${list.floors.map((g) => part(c.floors.length > 1 ? g.name : now.length && all.length > 6 ? this.t("home_all_rooms") : "", g.rooms))}
      ${list.other.length
        ? html`<section>
            <button class="row others" aria-expanded=${this._others} @click=${() => (this._others = !this._others)}><span>${this.t("home_other_rooms", { n: list.other.length })}</span>${icon(ICON.right, 16)}</button>
            ${this._others ? html`<div class="tiles">${list.other.map(tile)}</div>` : nothing}
          </section>`
        : nothing}`;
  }

  /** The home's own "Good night", if it has one: a button beside switching off. */
  private ownNight(b: Building): { name: string; run: () => void } | null {
    const ref = ownNight(this.hass!, b);
    if (!ref) return null;
    const btn = b.settings.buttons?.find((x) => `button:${x.id}` === ref);
    const [domain, service] = favoriteCall(ref);
    const deed: TileDeed = btn ? { what: "button", value: btn.id } : { what: "run", value: `${domain}.${service}|${ref}` };
    return { name: btn?.label ?? cleanName(this.hass!, ref, { plan: b }), run: () => (this.show(null), this.deed(deed)) };
  }

  private night(ids: string[]) {
    const hass = this.hass!;
    this.show(null);
    // a TV and a lamp both know turn_off; the message offers the way back
    void switchUndo(hass, ids, "off", { text: this.t("home_night_done", { n: ids.length }), from: this });
  }

  /** What one can open or change besides ("Cameras", a look), found by the start of its words. */
  private hits(q: string): SearchCommand[] {
    if (!q) return [];
    const looks = this.ctx.tablet ? [] : LOOKS.map((l) => ({ icon: ICON.sliders, label: this.t(`theme_${l}` as I18nKey), run: () => this.run("look", l) }));
    const plans = [0, 1].map((n) => ({ icon: ICON.house, label: this.t(n ? "view_2d" : "view_3d"), run: () => this.run("plan2d", String(n)) }));
    const now = { icon: ICON.list, label: this.t("now_title"), run: () => this.show("now") };
    return [...this.commands(), now, ...looks, ...plans]
      .filter((c) => commandHit(c.label, q))
      .slice(0, 3)
      .map((c) => ({ icon: icon(c.icon, 20), name: c.label, run: c.run }));
  }

  private find() {
    const q = this._q.trim().toLocaleLowerCase();
    const mic = this.info?.mic ? html`<button class="ghost" aria-label=${this.t("voice_button")} title=${this.t("voice_button")} @click=${() => this.run("mic")}>${icon(ICON.mic, 20)}</button>` : nothing;
    return html`<div class="field" data-pull>
        ${icon(ICON.search, 20)}
        <input
          type="search"
          aria-label=${this.t("find")}
          placeholder=${this.t("find_placeholder")}
          .value=${this._q}
          @input=${(e: Event) => {
            // the panel stands on the bar: with fewer lines it would sink away under the field one types in
            this.style.minHeight ||= `${this.offsetHeight}px`;
            this._q = (e.target as HTMLInputElement).value;
          }}
          @keydown=${(e: KeyboardEvent) => this.renderRoot.querySelector<Fp3dResults>("h3d-results")?.key(e)}
        />
        ${mic}${this.x()}
      </div>
      <div class="scroll">
        ${q
          ? html`<h3d-results
              .hass=${this.hass}
              .building=${this.building}
              .q=${q}
              .commands=${this.hits(q)}
              @answer-room=${(e: CustomEvent<{ floorId: string; roomId: string }>) => this.run("room", `${e.detail.floorId}|${e.detail.roomId}`)}
              @answer-item=${(e: CustomEvent<SearchItem>) => {
                this.show(null);
                this.dispatchEvent(new CustomEvent("bar-find", { detail: e.detail, bubbles: true, composed: true }));
              }}
            ></h3d-results>`
          : this.column && this.favs().length
            ? html`<h3>${this.t("home_favs")}</h3>${this.favsBody()}`
            : this.roomList()}
      </div>`;
  }

  private x() {
    return html`<button class="ghost x" aria-label=${this.t("close")} title=${this.t("close")} @click=${() => this.show(null)}>${icon(ICON.x, 22)}</button>`;
  }

  private page(title: string, body: unknown, scroll = true) {
    const back = this.parent;
    return html`<header data-pull>
        ${back ? html`<button class="ghost back" aria-label=${this.t("back")} title=${this.t("back")} @click=${() => this.show(back)}>${icon(ICON.back, 24)}</button>` : nothing}
        <h2>${title}</h2>
        ${this.x()}
      </header>
      ${scroll ? html`<div class="scroll">${body}</div>` : body}`;
  }

  /** The page asked for, with its name. */
  private body(): { name: string; page: unknown } {
    const hass = this.hass!;
    const b = this.building;
    const t = (k: I18nKey, v?: Record<string, string | number>) => this.t(k, v);
    const of = (name: string, body: unknown, scroll = true) => ({ name, page: this.page(name, body, scroll) });
    switch (this.sheet) {
      case "find":
        return { name: t("find"), page: this.find() };
      case "now":
        return { name: t("now_title"), page: this.now() };
      case "covers":
        return of(t("nav_covers"), b ? coversList(coverFloors(hass, b), { allUp: t("nav_all_up"), allDown: t("nav_all_down"), open: t("cover_open"), stop: t("cover_stop"), close: t("cover_close") }, (ids, service) => moveCovers(hass, ids, service), (id) => this.run("device", id)) : nothing);
      case "favs":
        return of(t("home_favs"), this.favsBody());
      case "rooms":
        return of(t("nav_rooms"), this.roomList());
      case "cards":
        return of(t("holos"), this.cards());
      case "shows":
        return of(t("view_btn"), b ? this.shows(b) : nothing);
      case "views":
        return of(t("home_views"), this.views());
      case "recent":
        need(loadRecentChanges);
        return of(t("chg_title"), html`<h3d-recent-changes .hass=${hass} .canEdit=${this.ctx.canEdit} .phone=${this.phone} @recent-plan=${() => this.run("settings", "backup")}></h3d-recent-changes>`);
      case "change":
        return of(t("home_change_house"), this.change());
      case "lights":
        return of(t("home_lights"), lightsPage({ hass, building: b!, t, lit: this.lit, seen: this.seen, guarded: this.guarded, undo: this.undo, go: (r) => this.run("room", `${r.floorId}|${r.roomId}`) }));
      case "night": {
        if (!b) break;
        const plan = nightPlan(hass, b, this.input, this.guarded);
        const flip = (p: NightPart) => {
          const off = new Set(this._nightOff);
          if (!off.delete(p)) off.add(p);
          this._nightOff = off;
        };
        const go = (it: NightPlan["open"][number]) => this.dispatchEvent(new CustomEvent("more-go", { detail: { floorId: it.floorId, roomId: it.roomId, opening: it.opening, entity: it.entity } }));
        return of(t("home_night"), nightPage({ t, plan, off: this._nightOff, flip, go, run: (ids) => this.night(ids), own: this.ownNight(b), close: () => this.show(null) }));
      }
      case "tile":
        if (!b || !this.ctx.canEdit) break;
        need(loadTileEditor);
        return {
          name: t("home_first_screen"),
          page: html`<h3d-tile-editor
            class=${this.phone ? "phone" : ""}
            .hass=${hass}
            .building=${b}
            .rooms=${this.rooms}
            .lit=${this.lit}
            .guarded=${this.guarded}
            .chips=${this.info?.chips ?? []}
            .parts=${[...this.parts().values()]}
            .open=${this.slotAt}
            .back=${!!this.parent}
            .phone=${this.phone}
            .everywhere=${!!this.ctx?.tilesOn}
            @tiles-on=${(e: CustomEvent<{ all: boolean; say: string }>) => this.do("tiles-on", JSON.stringify(e.detail))}
            @tiles-save=${(e: CustomEvent<TilesSave>) => this.do("tiles", JSON.stringify(e.detail))}
            @tiles-back=${() => this.show(this.parent)}
            @tiles-close=${() => this.show(null)}
          ></h3d-tile-editor>`,
        };
    }
    return of(t("nav_more"), this.more());
  }

  private now() {
    const hass = this.hass!;
    return html`<h3d-now-list
      mode="page"
      .items=${this.input ? nowItems(this.input, nowWords(hass)) : []}
      .labels=${nowLabels(hass)}
      @now-mode=${(e: CustomEvent<NowMode>) => this.show(e.detail === "check" ? "check" : null)}
      @now-go=${(e: CustomEvent<NowTarget>) => this.dispatchEvent(new CustomEvent("more-go", { detail: e.detail }))}
      @now-hide=${(e: CustomEvent<NowTarget & { kind?: string }>) => this.do("alert-dismiss", JSON.stringify({ kind: e.detail.kind, entity: e.detail.entity }))}
      .mayHide=${this.ctx.canEdit}
      @now-act=${(e: CustomEvent<NowAction>) => nowAct(hass, e.detail)}
    ></h3d-now-list>`;
  }

  protected render() {
    if (!this.hass || !this.ctx) return nothing;
    const { name, page } = this.body();
    return html`<div class="panel" role="dialog" tabindex="-1" aria-label=${name}><div class="pull" data-pull aria-hidden="true"><i></i></div>${page}</div>`;
  }

  static styles = [
    tokens,
    controls,
    menuCss,
    coversCss,
    pagesCss,
    savedViewsCss,
    sheetCss,
    css`
      :host {
        display: flex;
        flex-direction: column;
        font-size: 0.9375rem;
        color: var(--fp3d-text);
      }
      .panel {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-height: 0;
        padding: 14px;
        box-sizing: border-box;
        border-radius: 20px;
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
        overflow: hidden;
        outline: none;
        animation: up 160ms ease-out;
      }
      @keyframes up {
        from {
          opacity: 0;
          translate: 0 8px;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .panel {
          animation: none;
        }
      }
      :host(.now) .panel {
        padding: 0;
      }
      /* the grab bar of a phone's sheet: the whole strip takes the finger */
      .pull {
        display: none;
      }
      :host(.phone) .pull {
        display: grid;
        place-items: center;
        flex: none;
        height: 22px;
        margin: -10px 0 -8px;
        touch-action: none;
      }
      :host(.phone.now) .pull {
        margin: 0 0 -8px;
      }
      :host(.phone) .field {
        touch-action: none;
      }
      .pull i {
        ${unsafeCSS(PULL_BAR)}
      }
      p.hint {
        margin: 6px 10px 0;
        font-size: 0.875rem;
        line-height: 1.4;
        color: var(--fp3d-muted);
      }
      .last {
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px solid var(--fp3d-line);
      }
      .row[aria-selected="true"] {
        background: var(--hover);
      }
      .seg {
        display: flex;
        padding: 3px;
        border-radius: 14px;
        background: var(--soft);
      }
      .seg button {
        flex: 1;
        border-radius: 11px;
        font-weight: 600;
        color: var(--fp3d-muted);
      }
      .seg button[aria-pressed="true"] {
        background: var(--fp3d-accent);
        color: var(--fp3d-accent-text);
      }
      .tiles {
        display: grid;
        /* two beside each other; with very large text one, so that no name breaks within a word */
        grid-template-columns: repeat(auto-fill, minmax(min(100%, max(9.5rem, 50% - 4px)), 1fr));
        gap: 8px;
      }
      .tile {
        display: grid;
        align-content: center;
        gap: 2px;
        min-height: 68px;
        padding: 8px 14px;
        border-radius: 18px;
        background: var(--soft);
        text-align: start;
      }
      .tile b {
        font-size: 1.0625rem;
        line-height: 1.2;
        font-weight: 650;
        overflow-wrap: anywhere;
        hyphens: auto;
      }
      .tile small:empty {
        display: none;
      }
      .others {
        color: var(--fp3d-muted);
      }
      .others svg {
        transition: rotate 0.15s;
      }
      .others[aria-expanded="true"] svg {
        rotate: 90deg;
      }
      .tile em {
        font-style: normal;
        font-weight: 600;
        color: var(--fp3d-accent);
      }
      .tile[aria-current] {
        box-shadow: inset 0 0 0 2px var(--fp3d-accent);
      }
      .home:not(:has(small)):empty {
        display: none;
      }
      @media (hover: hover) {
        .tile:hover {
          background: var(--hover);
        }
      }
      /* a phone: from the buttons up, over the whole width */
      :host(.phone) .panel {
        border-radius: 26px 26px 0 0;
        box-shadow: none;
      }
    `,
  ];
}

defineElement("h3d-view-more", Fp3dViewMore);
