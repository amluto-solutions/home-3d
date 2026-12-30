// The page "Tiles of the first screen" (#860): the tiles as a phone shows them, all pages below each other, to put in order
// with a finger, the mouse or the keys, to add and to delete; behind each tile what it is about, what it shows and what a tap
// does. Three steps, each with its arrow: all tiles → one tile → one choice from a list. What is changed is kept at once
// (tiles-save), with Undo; the rules of the list are tile-list.ts's, what a tile says is home-tiles.ts's.
//
// A chunk of its own (load-parts.ts), loaded when the page is opened, together with the texts that only it shows.

import { css, html, LitElement, nothing, type PropertyValues, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { announce } from "../announce.ts";
import { BackLayers } from "../back-stack.ts";
import { defineElement } from "../define.ts";
import type { ChipView } from "../energy-chips.ts";
import { canToggle, CHIP, houseTiles, starts, tileFacts, tileThere, tileView, VIEW, type HomeTile, type TileView } from "../home-tiles.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { bareIconName, filterIcons, loadIcons, type IconEntry } from "../icon-list.ts";
import type { LitRoom } from "../lights-once.ts";
import { maySwitch } from "../may-switch.ts";
import { TILE_TAPS, type Building, type TileSpec } from "../model.ts";
import { cleanName, planName } from "../names.ts";
import type { RoomTile } from "../room-tiles.ts";
import { signOf, stateWords } from "../state-words.ts";
import { tokens } from "../styles.ts";
import { attributesOf, entityIndex, findIn, pageIndex, refName, serviceIndex, serviceName, tileIndex, viewIndex, type Found } from "../tile-choices.ts";
import { about, changed, isFirstList, keysOf, moved, pagesOf, specOf, TILE_MAX, without, written, type Placed, type TileEntry } from "../tile-list.ts";
import type { HomeAssistant } from "../types.ts";
import type { ViewPart, ViewParts } from "../view-parts.ts";
import { menuCss, menuSegment, menuSwitch } from "./menu-css.ts";
import { sheetCss } from "./sheet-css.ts";
import { faceBody, faceClass, faceCss } from "./tile-face.ts";
import { ICON, icon } from "./view-icons.ts";

/** The list as it is to be kept (null: Home 3D chooses), and the words for the message with Undo. */
export interface TilesSave {
  tiles: TileEntry[] | null;
  say: string;
}

/** How long a finger rests on a tile before it lifts: shorter than the first screen's own long press, as nothing else waits for it here. */
const HOLD_MS = 260;
/** A finger that moved this far (px) before that scrolls; a mouse that did drags. */
const SLOP = 8;
/** After a tile has moved, the pointer goes this far (px) before the next one makes room: a wide tile would jump to and fro. */
const SETTLE = 14;
/** So near (px) to the edge of the list it scrolls by itself. */
const EDGE = 56;
const ROWS = 60;
const SLIDE = { duration: 260, easing: "cubic-bezier(0.22, 0.8, 0.24, 1)" };

/** What is being chosen from a list. */
type Pick = "add" | "ref" | "value" | "service" | "target" | "path" | "icon" | "view";

interface Drag {
  /** Its number in the list as it was. */
  from: number;
  /** The numbers of all tiles in the order they show now. */
  order: number[];
  ghost: HTMLElement;
  x: number;
  y: number;
  /** Where on the pages the pointer was when a tile last moved. */
  at: { x: number; y: number };
}

const calm = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The signs of what is no entity, as its tile has them. */
const SIGNS: Record<string, keyof typeof ICON> = { lights: "bulb", door: "door", climate: "heat", night: "moon", covers: "covers" };
/** In the search a lamp and a speaker of one name are told apart by their signs. */
const KINDS: Record<string, string> = { light: "lightbulb", switch: "toggle-switch-variant", input_boolean: "toggle-switch-variant", media_player: "television", cover: "blinds", climate: "thermostat", camera: "cctv", scene: "palette", script: "script-text", automation: "robot", button: "gesture-tap", input_button: "gesture-tap" };
const ON_OFF_TILE = /^(light|switch|input_boolean|fan|media_player)\.|^room:|^lights$/;

export class Fp3dTileEditor extends LitElement {
  static properties = {
    hass: { attribute: false },
    building: { attribute: false },
    rooms: { attribute: false },
    lit: { attribute: false },
    guarded: { attribute: false },
    chips: { attribute: false },
    parts: { attribute: false },
    open: { attribute: false },
    back: { attribute: false },
    phone: { attribute: false },
    everywhere: { attribute: false },
    _at: { state: true },
    _pick: { state: true },
    _q: { state: true },
    _more: { state: true },
    _drag: { state: true },
    _draft: { state: true },
    _bad: { state: true },
    _icons: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare building: Building | null;
  declare rooms: RoomTile[];
  declare lit: LitRoom[];
  declare guarded: ReadonlySet<string>;
  declare chips: ChipView[];
  /** The tile this page was opened for (a long press on it); null: all of them. */
  declare open: number | null;
  /** There is a page to go back to. */
  declare back: boolean;
  declare phone: boolean;
  /** This device shows them on a larger screen too (#863). */
  declare everywhere: boolean;
  /** The tile whose settings show. */
  private declare _at: number | null;
  private declare _pick: Pick | null;
  private declare _q: string;
  private declare _more: boolean;
  private declare _drag: Drag | null;
  /** What is being typed for the open tile: it shows at once and is kept when the field is left. */
  private declare _draft: Partial<TileSpec> | null;
  private declare _bad: boolean;
  private declare _icons: IconEntry[] | null;
  /** The parts of the view (view-parts.ts) a tile can be about, or a tap can switch. */
  declare parts: readonly ViewPart[];
  private byId: ViewParts = new Map();
  /** What a part of the view is being chosen for: a new tile, what the open one is about, or its tap. */
  private viewFor: "add" | "ref" | "tap" = "add";
  private index: { of: Pick; list: Found[] } | null = null;
  private named = false;
  /** Where the tiles stood before this drawing, by name. */
  private stood: Map<string, DOMRect> | null = null;
  /** The tile that lights up after the next drawing: just added or moved with a key. */
  private flash: { key: string; focus: boolean } | null = null;
  private hold: ReturnType<typeof setTimeout> | undefined;
  private off: (() => void) | null = null;
  private roll = 0;
  private dragged = false;
  private readonly layers = new BackLayers("tiles");

  constructor() {
    super();
    this.building = null;
    this.rooms = [];
    this.lit = [];
    this.guarded = new Set();
    this.chips = [];
    this.parts = [];
    this.open = null;
    this.back = false;
    this.phone = false;
    this.everywhere = false;
    this._at = null;
    this._pick = null;
    this._q = "";
    this._more = false;
    this._drag = null;
    this._draft = null;
    this._bad = false;
    this._icons = null;
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.letGo(false);
    this.layers.closeAll();
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private fire(type: string, detail?: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  private get admin(): boolean {
    return this.hass?.user?.is_admin === true;
  }

  // ---- the list ----

  private shown(): { auto: boolean; tiles: HomeTile[] } {
    const [hass, b] = [this.hass!, this.building!];
    return houseTiles(hass, b, tileFacts(hass, b, this.rooms), this.rooms, this.chips);
  }

  /** The list as it stands; one that Home 3D chose is written down with the first change, so nothing jumps. */
  private entries(): TileEntry[] {
    const saved = this.building?.settings.home_tiles;
    return saved && !isFirstList(saved) ? [...saved] : this.shown().tiles.map((t) => t.ref);
  }

  private save(list: TileEntry[] | null, say: string): void {
    this._draft = null;
    this.fire("tiles-save", { tiles: list && written(list), say } satisfies TilesSave);
  }

  /** A choice for the open tile. */
  private set(change: Partial<Record<keyof TileSpec, unknown>>): void {
    const at = this._at;
    if (at === null) return;
    const next = changed(this.entries(), at, change);
    if (JSON.stringify(written(next)) === JSON.stringify(written(this.entries()))) return void (this._draft = null);
    this.save(next, this.t("tiles_changed", { name: this.nameAt(at) }));
  }

  private nameAt(at: number): string {
    const list = this.entries();
    return list[at] ? this.nameOf(specOf(list[at]!)) : "";
  }

  private nameOf(spec: TileSpec): string {
    if (spec.name) return spec.name;
    if (spec.ref) return refName(this.hass!, this.building!, spec.ref, this.chips, (k, v) => this.t(k, v), this.parts);
    return tileView(this.hass!, this.building!, { slot: 0, ref: "", auto: false, spec }, tileFacts(this.hass!, this.building!, this.rooms), this.rooms, this.lit, undefined, undefined, this.byId).name || this.t("tiles_new");
  }

  private put(from: number, to: number, focus = false): void {
    const list = this.entries();
    if (to < 0 || to >= list.length || to === from) return;
    const say = this.t("tiles_moved", { name: this.nameAt(from), n: to + 1 });
    const next = moved(list, from, to);
    if (this._at === from) this._at = to;
    else this.flash = { key: this.keys(next)[to]!, focus };
    this.save(next, say);
    announce(say);
  }

  private drop(at: number): void {
    const list = this.entries();
    if (list.length < 2) return;
    const say = this.t("own_style_deleted", { name: this.nameAt(at) });
    this.save(without(list, at), say);
    this.go(null);
  }

  private add(entry: TileEntry): void {
    const list = [...this.entries(), entry];
    if (list.length > TILE_MAX) return;
    this.flash = { key: this.keys(list)[list.length - 1]!, focus: true };
    const spec = specOf(entry);
    this.save(list, this.t("tiles_added", { name: this.nameOf(spec) }));
    // one that only does something has nothing to do yet: its settings come next
    this.go(spec.ref ? null : list.length - 1);
  }

  /** The names the tiles keep while others move: what is kept of each. */
  private keys(list: readonly TileEntry[]): string[] {
    return keysOf(list.map((e) => JSON.stringify(specOf(e))));
  }

  // ---- from one step to the other ----

  private go(at: number | null, pick: Pick | null = null): void {
    this.flushField();
    this._at = at;
    this._pick = pick;
    this._q = "";
    this._bad = false;
    this._draft = null;
    this.index = null;
  }

  /** One step back; false: this is the first page. */
  up(): boolean {
    if (this._drag) this.letGo(false);
    else if (this._pick === "view" && this.viewFor !== "tap") this.go(this._at, this.viewFor);
    else if (this._pick) this.go(this._pick === "add" ? null : this._at);
    else if (this._at !== null) this.go(null);
    else return false;
    return true;
  }

  /** The phone's Back takes no focus away: what was typed is kept first. */
  private flushField(): void {
    const el = this.shadowRoot?.activeElement as HTMLElement | null;
    if (el?.matches?.("input, textarea")) el.blur();
  }

  protected willUpdate(changed: PropertyValues): void {
    if (changed.has("parts")) this.byId = new Map(this.parts.map((p) => [p.id, p]));
    if (changed.has("open") && this.open !== null) {
      this._at = this.open;
      this._pick = null;
    }
    // deleted meanwhile (Undo, another screen)
    if (changed.has("building") && this._at !== null && this.building && this._at >= this.entries().length) this._at = null;
    if (changed.has("_at") || changed.has("_pick")) this._more = false;
    this.stood = null;
    if (this._at === null && !this._pick && this.hasUpdated) this.stood = new Map(this.cells().map((el) => [el.dataset.k!, el.getBoundingClientRect()]));
  }

  private cells(): HTMLElement[] {
    return [...this.renderRoot.querySelectorAll<HTMLElement>(".all > .tile")];
  }

  protected updated(changed: PropertyValues): void {
    if (changed.has("_at") || changed.has("_pick")) {
      this.layers.syncAll([
        ["one", this._at !== null, () => this.go(null)],
        ["pick", !!this._pick, () => this.up()],
      ]);
      this.renderRoot.querySelector(".scroll")?.scrollTo?.({ top: 0 });
      // the field on a computer; a phone's keyboard would cover the list under it
      const typing = this._pick && matchMedia("(hover: hover) and (pointer: fine)").matches;
      if (this.hasUpdated && (changed.get("_at") !== undefined || changed.get("_pick") !== undefined)) this.renderRoot.querySelector<HTMLElement>(typing ? "input" : "h2")?.focus({ preventScroll: true });
    }
    if (this.stood?.size) this.slide(this.stood);
    const f = this.flash;
    const el = f && this._at === null && !this._pick ? this.cells().find((c) => c.dataset.k === f.key) : null;
    if (f && el) {
      this.flash = null;
      el.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
      if (f.focus) el.querySelector<HTMLElement>(".main")?.focus({ preventScroll: true });
      if (!calm()) el.animate([{ boxShadow: "inset 0 0 0 3px var(--fp3d-accent)" }, { boxShadow: "inset 0 0 0 3px transparent" }], { duration: 1100, easing: "ease-out" });
    }
  }

  /** The tiles go from where they stood to where they stand. */
  private slide(stood: Map<string, DOMRect>): void {
    if (calm()) return;
    for (const el of this.cells()) {
      const was = stood.get(el.dataset.k!);
      if (!was) continue;
      for (const a of el.getAnimations()) if (a.id === "slide") a.cancel();
      const now = el.getBoundingClientRect();
      const [dx, dy] = [was.left - now.left, was.top - now.top];
      if (Math.abs(dx) + Math.abs(dy) > 1) el.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], { ...SLIDE, id: "slide" });
    }
  }

  // ---- moving a tile ----

  private readonly press = (i: number) => (e: PointerEvent) => {
    this.dragged = false;
    if (e.button > 0 || !e.isPrimary || this._drag) return;
    const touch = e.pointerType !== "mouse";
    const el = (e.currentTarget as HTMLElement).closest<HTMLElement>(".tile")!;
    const { clientX: x, clientY: y } = e;
    const lift = (m: { clientX: number; clientY: number }) => this.lift(i, el, x, y, m, touch);
    const move = (m: PointerEvent) => {
      if (this._drag) return this.follow(m.clientX, m.clientY);
      if (Math.hypot(m.clientX - x, m.clientY - y) < SLOP) return;
      if (touch) this.off?.();
      else lift(m);
    };
    const up = () => (this._drag ? this.letGo(true) : this.off?.());
    const stop = () => (this._drag ? this.letGo(false) : this.off?.());
    this.off?.();
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", stop);
    this.off = () => {
      clearTimeout(this.hold);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", stop);
      this.off = null;
    };
    if (touch) this.hold = setTimeout(() => lift({ clientX: x, clientY: y }), HOLD_MS);
  };

  private lift(from: number, el: HTMLElement, x: number, y: number, at: { clientX: number; clientY: number }, touch: boolean): void {
    clearTimeout(this.hold);
    this.dragged = true;
    const box = el.getBoundingClientRect();
    const home = this.getBoundingClientRect();
    const ghost = el.cloneNode(true) as HTMLElement;
    ghost.className += " ghost-tile";
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.cssText = `left:${box.left - home.left}px;top:${box.top - home.top}px;width:${box.width}px;height:${box.height}px`;
    this.renderRoot.querySelector(".air")!.append(ghost);
    if (!calm()) ghost.animate([{ scale: "1", boxShadow: "0 0 0 rgba(0,0,0,0)" }, {}], { duration: 180, easing: "ease-out" });
    if (touch) navigator.vibrate?.(12);
    const g = this.renderRoot.querySelector(".all")!.getBoundingClientRect();
    this._drag = { from, order: this.entries().map((_, n) => n), ghost, x, y, at: { x: x - g.left, y: y - g.top } };
    this.follow(at.clientX, at.clientY);
    this.rollOn();
  }

  private follow(x: number, y: number): void {
    const d = this._drag;
    if (!d) return;
    // it stays on the page: beside it the panel ends
    const on = (by: number, from: number, room: number) => `${Math.max(-from - 6, Math.min(room - from + 6, by))}px`;
    d.ghost.style.translate = `${on(x - d.x, d.ghost.offsetLeft, this.offsetWidth - d.ghost.offsetWidth)} ${on(y - d.y, d.ghost.offsetTop, this.offsetHeight - d.ghost.offsetHeight)}`;
    this.pointer = { x, y };
    const grid = this.renderRoot.querySelector<HTMLElement>(".all");
    if (!grid) return;
    // where the tiles will stand, not where they are on their way
    const g = grid.getBoundingClientRect();
    const [gx, gy] = [x - g.left, y - g.top];
    if (Math.hypot(gx - d.at.x, gy - d.at.y) < SETTLE) return;
    const over = this.cells().find((c) => gx >= c.offsetLeft && gx < c.offsetLeft + c.offsetWidth && gy >= c.offsetTop && gy < c.offsetTop + c.offsetHeight);
    const last = d.order[d.order.length - 1]!;
    const to = over ? Number(over.dataset.i) : gy > g.height - 4 ? last : null;
    if (to === null || to === d.from) return;
    this._drag = { ...d, order: moved(d.order, d.order.indexOf(d.from), d.order.indexOf(to)), at: { x: gx, y: gy } };
  }

  private pointer = { x: 0, y: 0 };
  /** Near the top or the foot of the list it scrolls, the faster the nearer. */
  private rollOn(): void {
    cancelAnimationFrame(this.roll);
    const list = this.renderRoot.querySelector<HTMLElement>(".scroll");
    const turn = () => {
      if (!this._drag || !list) return;
      const r = list.getBoundingClientRect();
      const { x, y } = this.pointer;
      const by = y < r.top + EDGE ? -(r.top + EDGE - y) : y > r.bottom - EDGE ? y - (r.bottom - EDGE) : 0;
      if (by) {
        const was = list.scrollTop;
        list.scrollTop += Math.max(-14, Math.min(14, by / 4));
        if (list.scrollTop !== was) this.follow(x, y);
      }
      this.roll = requestAnimationFrame(turn);
    };
    this.roll = requestAnimationFrame(turn);
  }

  private letGo(keep: boolean): void {
    this.off?.();
    clearTimeout(this.hold);
    cancelAnimationFrame(this.roll);
    const d = this._drag;
    if (!d) return;
    this._drag = null;
    const to = d.order.indexOf(d.from);
    if (keep && to !== d.from) {
      const list = this.entries();
      const say = this.t("tiles_moved", { name: this.nameAt(d.from), n: to + 1 });
      this.save(moved(list, d.from, to), say);
    }
    // the tile comes down where it belongs
    void this.updateComplete.then(() => {
      const el = this.cells()[keep ? to : d.from];
      if (!el || calm() || !d.ghost.isConnected) return d.ghost.remove();
      const [a, b] = [d.ghost.getBoundingClientRect(), el.getBoundingClientRect()];
      const [dx, dy] = [b.left + b.width / 2 - a.left - a.width / 2, b.top + b.height / 2 - a.top - a.height / 2];
      el.classList.add("landing");
      const at = d.ghost.style.translate.split(" ").map(parseFloat) as [number, number];
      d.ghost.animate([{}, { translate: `${at[0] + dx}px ${at[1] + dy}px`, scale: "1", boxShadow: "0 0 0 rgba(0,0,0,0)" }], { duration: 220, easing: "cubic-bezier(0.3, 0, 0.2, 1)", fill: "forwards" }).finished.finally(() => {
        el.classList.remove("landing");
        d.ghost.remove();
      });
    });
  }

  /** A finger that holds a tile scrolls nothing and pulls no panel. */
  private readonly touchMove = {
    handleEvent: (e: TouchEvent) => {
      if (!this._drag) return;
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
    },
    passive: false,
  };

  private readonly key = (i: number) => (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      return this.drop(i);
    }
    const side = this.matches(":dir(rtl)") ? -1 : 1;
    const step = { ArrowLeft: -side, ArrowRight: side, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    this.put(i, i + step, true);
  };

  // ---- drawing ----

  /** What each tile says; one whose device is gone, or that has nothing yet, says so. */
  private views(tiles: readonly HomeTile[]): { v: TileView; gone: boolean }[] {
    const [hass, b] = [this.hass!, this.building!];
    const facts = tileFacts(hass, b, this.rooms);
    return tiles.map((x) => {
      const gone = (!!x.ref || !!x.spec?.tap?.view) && !tileThere(hass, b, facts, this.rooms, this.chips, x, this.byId);
      if (!gone) {
        const v = tileView(hass, b, x, facts, this.rooms, this.lit, this.guarded, this.chips, this.byId);
        return { v: v.title ? v : { ...v, title: this.t("tiles_new") }, gone };
      }
      const name = this.nameOf(x.spec ?? { ref: x.ref });
      return { gone, v: { slot: x.slot, ref: x.ref, key: "", auto: false, icon: "scene", mdi: "help-circle-outline", name, value: "", title: name, detail: this.t("tiles_gone"), lit: false, warn: true, camera: null, open: { what: "none", value: null }, ask: false, button: null, says: true } };
    });
  }

  /** The corners of its page that a tile fills. */
  private corners(p: Placed<unknown>, rows: number): string {
    const [first, last] = [p.row === 0, p.row === rows - 1];
    const [start, end] = [!p.col, p.full || p.col === 1];
    return [first && start && "ss", first && end && "se", last && start && "es", last && end && "ee"].filter(Boolean).join(" ");
  }

  private header(title: string, back: (() => void) | null): TemplateResult {
    return html`<header data-pull>
      ${back ? html`<button class="ghost back" aria-label=${this.t("back")} title=${this.t("back")} @click=${back}>${icon(ICON.back, 24)}</button>` : nothing}
      <h2 tabindex="-1">${title}</h2>
      <button class="ghost x" aria-label=${this.t("close")} title=${this.t("close")} @click=${() => this.fire("tiles-close")}>${icon(ICON.x, 22)}</button>
    </header>`;
  }

  /** Which screens have the tiles: a choice of this device. */
  private screens() {
    return html`<div class="list screens">
        ${menuSegment<boolean>(nothing, this.t("tiles_on"), this.everywhere, [[false, this.t("tiles_on_phone")], [true, this.t("tiles_on_all")]], (x) => x !== this.everywhere && this.fire("tiles-on", { all: x, say: `${this.t("tiles_on")}: ${this.t(x ? "tiles_on_all" : "tiles_on_phone")}` }))}
      </div>
      <p class="hint">${this.t("st_row_device")}</p>`;
  }

  private overview() {
    const { auto, tiles } = this.shown();
    const list = this.entries();
    const keys = this.keys(list);
    const views = this.views(tiles);
    const order = this._drag?.order ?? tiles.map((_, i) => i);
    const pages = pagesOf(order, (i) => !!tiles[i]?.spec?.wide);
    const place = new Map<number, { p: Placed<number>; page: number; rows: number }>();
    pages.forEach((page, n) => {
      const rows = page[page.length - 1]!.row + 1;
      for (const p of page) place.set(p.item, { p, page: n, rows });
    });
    // each page has its two rows and one for its dots
    const row = (page: number) => page * 3 + 1;
    const bands = pages.map((p) => `minmax(var(--tile-h, 72px), auto) ${p[p.length - 1]!.row ? "minmax(var(--tile-h, 72px), auto)" : "0"} ${pages.length > 1 ? "24px" : "0"}`);
    const mouse = typeof matchMedia === "function" && matchMedia("(hover: hover) and (pointer: fine)").matches;
    return html`${this.header(this.t("home_first_screen"), this.back ? () => this.fire("tiles-back") : null)}
      <div class="scroll">
        ${this.phone ? nothing : this.screens() /* a larger screen shows none before this is chosen */}
        <p class="hint" id="how">${this.t(mouse ? "tiles_hint_mouse" : "tiles_hint")}</p>
        <div class="card-of-tiles">
          <div class="all ${this._drag ? "moving" : ""}" role="list" style="grid-template-rows: ${bands.join(" ")}" @touchmove=${this.touchMove} @contextmenu=${(e: Event) => e.preventDefault()}>
            ${pages.map((page, n) => html`<i class="page" style="grid-area: ${row(n)} / 1 / span ${page[page.length - 1]!.row + 1} / span 2"></i>${pages.length > 1 ? html`<span class="dots" aria-hidden="true" style="grid-area: ${row(n) + 2} / 1 / auto / span 2">${pages.map((_, m) => html`<i class=${m === n ? "at" : ""}></i>`)}</span>` : nothing}`)}
            ${repeat(
              tiles,
              (_, i) => keys[i],
              (_, i) => {
                const { v, gone } = views[i]!;
                const { p, page, rows } = place.get(i)!;
                const held = this._drag?.from === i;
                return html`<div class="${faceClass(v, { place: p, button: gone || !!v.button })} ${this.corners(p, rows)} ${gone ? "gone" : ""} ${held ? "held" : ""}" role="listitem" data-k=${keys[i]!} data-i=${i} style="grid-area: ${row(page) + p.row} / ${p.col + 1} / auto / span ${p.full ? 2 : 1}">
                  <button class="main" aria-describedby="how" @pointerdown=${this.press(i)} @keydown=${this.key(i)} @click=${() => (this.dragged ? (this.dragged = false) : this.go(i))}>${faceBody(v)}</button>
                  ${gone && tiles.length > 1 ? html`<button class="act bin" aria-label=${`${v.title}: ${this.t("delete")}`} title=${this.t("delete")} @click=${() => this.drop(i)}>${icon(ICON.x, 22)}</button>` : v.button ? html`<span class="act ${v.button.to}" aria-hidden="true">${icon(ICON.power, 24)}<span>${v.button.label}</span></span>` : nothing}
                </div>`;
              },
            )}
          </div>
        </div>
        ${tiles.length < TILE_MAX ? html`<button class="add" @click=${() => this.go(null, "add")}>${icon(ICON.plus, 24)}<b>${this.t("tiles_add")}</b></button>` : html`<p class="hint">${this.t("tiles_full", { n: TILE_MAX })}</p>`}
        ${this.phone ? this.screens() : nothing}
        <div class="list last">
          <button class="row switch" role="switch" aria-checked=${auto ? "true" : "false"} @click=${() => (auto ? this.save(list, this.t("tiles_auto_off")) : this.save(null, this.t("tiles_auto_on")))}><span>${this.t("home_tile_auto")}<small>${this.t("home_tile_auto_hint")}</small></span><i class="sw-i" aria-hidden="true"></i></button>
        </div>
      </div>
      <div class="air"></div>`;
  }

  /** A row whose value is chosen from a list of its own. */
  private choice(label: string, value: string, pick: Pick, sign: TemplateResult | typeof nothing = nothing, off = false) {
    return html`<button class="row lead" ?disabled=${off} @click=${() => this.go(this._at, pick)}><span>${label}</span><b>${sign}${value}</b>${icon(ICON.right, 16)}</button>`;
  }

  private select(label: string, now: string, options: readonly (readonly [string, string])[], pick: (v: string) => void, off = false) {
    return html`<label class="row pick"><span>${label}</span><select ?disabled=${off} .value=${now} @change=${(e: Event) => pick((e.target as HTMLSelectElement).value)}>${options.map(([v, text]) => html`<option value=${v} ?selected=${v === now}>${text}</option>`)}</select></label>`;
  }

  private one(at: number) {
    const [hass, b] = [this.hass!, this.building!];
    const list = this.entries();
    const kept = specOf(list[at]!);
    const spec: TileSpec = { ...kept, ...this._draft };
    const { tiles } = this.shown();
    const mine = { ...tiles[at]!, spec };
    const views = this.views(tiles.map((x, i) => (i === at ? mine : x)));
    const pages = pagesOf(tiles.map((_, i) => i), (i) => !!(i === at ? spec : tiles[i]!.spec)?.wide);
    const page = pages.find((p) => p.some((x) => x.item === at))!;
    const { v, gone } = views[at]!;
    const plain = this.views([{ ...tiles[at]!, spec: kept.ref ? { ref: kept.ref } : { ...kept, name: undefined } }])[0]!.v;
    const entity = kept.ref?.includes(".") && !gone ? kept.ref : null;
    const source = kept.value ?? entity;
    const tap = kept.tap?.view ? "view" : (kept.tap?.action ?? (kept.ref ? "auto" : "none"));
    const taps: [string, string][] = [
      ...(kept.ref ? [["auto", this.t("home_tile_auto")] as [string, string]] : []),
      ...TILE_TAPS.filter((x) => x === tap || (x === "more_info" ? !!entity : x === "toggle" ? !!kept.ref && canToggle(kept.ref) && (!entity || maySwitch(hass, entity, this.guarded, planName(b, entity)) !== "sheet") : x === "service" ? this.admin : true)).map((x): [string, string] => [x, this.t(({ more_info: "item_action_more_info", toggle: "item_action_toggle", navigate: "item_action_navigate", service: "item_action_perform_action", none: "item_action_none" } as const)[x])]),
    ];
    // (before the last one, "Nothing")
    if (this.parts.length || tap === "view") taps.splice(-1, 0, ["view", this.t("tiles_view_tap")]);
    // an action runs with the rights of whoever taps: only an administrator chooses one
    const locked = tap === "service" && !this.admin;
    const hasValue = !!(plain.value || kept.value || kept.attribute);
    // what shows while nobody chose: beside a button there is room for one line
    const roomy = !v.button || v.says || page.find((x) => x.item === at)!.full;
    const shows = kept.show ?? (v.detail && roomy ? "both" : v.title === v.name ? "text" : "value");
    const button = !!kept.ref && !gone && ON_OFF_TILE.test(kept.ref);
    const does = starts(v.open) || (button && kept.button !== false);
    const attributes = source ? attributesOf(hass, source) : [];
    return html`${this.header(this.t("home_change_tile"), () => this.up())}
      <div class="scroll">
        <div class="card-of-tiles">
          <div class="all one">
            <i class="page" style="grid-area: 1 / 1 / span ${page[page.length - 1]!.row + 1} / span 2"></i>
            ${page.map((p) => {
              const x = views[p.item]!;
              const on = p.item === at;
              return html`<div class="${faceClass(x.v, { place: p, button: !!x.v.button })} ${this.corners(p, page[page.length - 1]!.row + 1)} ${on ? "mine" : "other"}" style="grid-area: ${p.row + 1} / ${p.col + 1} / auto / span ${p.full ? 2 : 1}">
                <button class="main" aria-current=${on ? "true" : nothing} @click=${() => !on && this.go(p.item)}>${faceBody(x.v)}</button>
                ${x.v.button ? html`<span class="act ${x.v.button.to}" aria-hidden="true">${icon(ICON.power, 24)}<span>${x.v.button.label}</span></span>` : nothing}
              </div>`;
            })}
          </div>
        </div>
        ${tiles.length > 1
          ? html`<div class="tools">
              <button class="tool" aria-label=${this.t("tiles_earlier")} title=${this.t("tiles_earlier")} ?disabled=${at === 0} @click=${() => this.put(at, at - 1)}>${icon(ICON.back, 24)}</button>
              <button class="tool" aria-label=${this.t("tiles_later")} title=${this.t("tiles_later")} ?disabled=${at === tiles.length - 1} @click=${() => this.put(at, at + 1)}>${icon(ICON.right, 24)}</button>
              <button class="tool delete" @click=${() => this.drop(at)}>${this.t("delete")}</button>
            </div>`
          : nothing}
        <div class="list">
          ${this.choice(this.t("tiles_about"), kept.ref ? refName(hass, b, kept.ref, this.chips, (k, x) => this.t(k, x), this.parts) : this.t("tiles_action"), "ref")}
          <label class="row text"><span>${this.t("own_style_name")}</span><input type="text" maxlength="80" .value=${spec.name ?? ""} placeholder=${plain.name || this.t("tiles_new")} @input=${(e: Event) => (this._draft = { name: (e.target as HTMLInputElement).value.trim() || undefined })} @change=${(e: Event) => this.set({ name: (e.target as HTMLInputElement).value.trim() || undefined })} @keydown=${(e: KeyboardEvent) => e.key === "Enter" && (e.target as HTMLElement).blur()} /></label>
          ${hasValue ? menuSegment<string>(nothing, this.t("tiles_show"), shows, [["text", this.t("own_style_name")], ["value", this.t("tiles_show_value")], ["both", this.t("tiles_show_both")]], (x) => x !== shows && this.set({ show: x })) : nothing}
          ${this.select(this.t("tiles_tap"), tap, taps, (x) => (x === "view" ? this.pickView("tap") : this.set(x === "auto" ? { tap: undefined } : { tap: { action: x } })), false)}
          ${tap === "view" ? html`<button class="row lead" @click=${() => this.pickView("tap")}><span>${this.t("card_view_3d")}</span><b>${this.byId.get(kept.tap!.view!)?.name ?? this.t("tiles_gone")}</b>${icon(ICON.right, 16)}</button>` : nothing}
          ${tap === "navigate" ? this.choice(this.t("nav_page"), this.pageName(kept.tap?.target) || this.t("tiles_page_find"), "path") : nothing}
          ${tap === "service" ? this.service(kept, locked) : nothing}
          ${does ? menuSwitch(nothing, v.ask || !!kept.confirm, this.t("item_action_confirm"), () => !(v.ask && !kept.confirm) && !locked && this.set({ confirm: kept.confirm ? undefined : true })) : nothing}
          ${menuSwitch(nothing, !!kept.wide, this.t("tiles_wide"), () => this.set({ wide: kept.wide ? undefined : true }))}
        </div>
        <div class="list last">
          <button class="row fold" aria-expanded=${this._more} @click=${() => (this._more = !this._more)}><span>${this.t("nav_more")}</span>${icon(ICON.right, 16)}</button>
          ${this._more
            ? html`${tap === "service" && kept.tap?.target && !this.sent(kept) ? this.data(kept, locked) : nothing} ${this.choice(this.t("tiles_icon"), kept.icon ?? this.t("home_tile_auto"), "icon", kept.icon ? html`<ha-icon .icon=${`mdi:${kept.icon}`}></ha-icon>` : nothing)}
              ${this.choice(this.t("tiles_value"), kept.value ? this.entityName(kept.value) : this.t(kept.ref ? "tiles_value_own" : "chg_none"), "value")}
              ${attributes.length ? this.select(this.t("tiles_attribute"), kept.attribute ?? "", [["", this.t("tiles_state")], ...attributes], (x) => this.set({ attribute: x || undefined })) : nothing}
              ${button ? menuSwitch(nothing, kept.button !== false, this.t("tiles_button"), () => this.set({ button: kept.button === false ? undefined : false })) : nothing}`
            : nothing}
        </div>
      </div>`;
  }

  /** The list of the view's parts, for what one is chosen for. */
  private pickView(what: "add" | "ref" | "tap"): void {
    this.viewFor = what;
    this.go(this._at, "view");
  }

  private entityName(id: string): string {
    return this.hass!.states[id] ? cleanName(this.hass!, id, { plan: this.building! }) : id;
  }

  private pageName(path: string | undefined): string {
    return path ? (pageIndex(this.hass!).find((p) => p.ref === path)?.name ?? path) : "";
  }

  /** The action a tap runs: which one, for which device, and what else is sent with it. */
  private service(spec: TileSpec, locked: boolean) {
    this.nameActions();
    const target = spec.tap?.target;
    const one = this.sentTo(spec);
    const text = this.sent(spec);
    return html`${this.choice(this.t("tiles_service"), target ? serviceName(this.hass!, target) : this.t("tiles_service_find"), "service", nothing, locked)}
      ${target ? this.choice(this.t("tiles_target"), one ? this.entityName(one) : "–", "target", nothing, locked) : nothing} ${target && text ? this.data(spec, locked) : nothing}
      ${locked ? html`<p class="hint">${this.t("tiles_admin")}</p>` : nothing}`;
  }

  /** Home Assistant sends the names of its actions only when a page asks for them. */
  private nameActions(): void {
    if (this.named) return;
    this.named = true;
    const h = this.hass as { loadBackendTranslation?(kind: string): Promise<unknown> } | undefined;
    void h?.loadBackendTranslation?.("services").then(
      () => {
        if (this.index?.of === "service") this.index = null;
        this.requestUpdate();
      },
      () => undefined, // without them an action goes by its address
    );
  }

  /** The one device an action is for. */
  private sentTo(spec: TileSpec): string | null {
    const id = spec.tap?.data?.entity_id;
    return typeof id === "string" ? id : null;
  }

  /** What is sent besides the device, as somebody would write it. */
  private sent(spec: TileSpec): string {
    const { entity_id, ...rest } = spec.tap?.data ?? {};
    const extra = entity_id !== undefined && !this.sentTo(spec) ? { entity_id, ...rest } : rest;
    return Object.keys(extra).length ? JSON.stringify(extra, null, 1) : "";
  }

  private data(spec: TileSpec, locked: boolean) {
    const one = this.sentTo(spec);
    const text = this.sent(spec);
    const send = (e: Event) => {
      const typed = (e.target as HTMLTextAreaElement).value.trim();
      let data: unknown = {};
      try {
        data = typed ? JSON.parse(typed) : {};
      } catch {
        data = null;
      }
      this._bad = !data || typeof data !== "object" || Array.isArray(data);
      if (!this._bad) this.set({ tap: { ...spec.tap, data: { ...(one ? { entity_id: one } : {}), ...(data as object) } } });
    };
    return html`<label class="row text data"><span>${this.t("own_data")}</span><textarea rows=${Math.max(2, Math.min(6, text.split("\n").length))} spellcheck="false" autocapitalize="off" ?disabled=${locked} .value=${text} @change=${send}></textarea></label>
      ${this._bad ? html`<p class="hint bad" role="alert">${this.t("own_data_bad")}</p>` : nothing}`;
  }

  // ---- choosing from a list ----

  private list(pick: Pick): Found[] {
    if (this.index?.of === pick) return this.index.list;
    const [hass, b] = [this.hass!, this.building!];
    const t = (k: I18nKey, v?: Record<string, string | number>) => this.t(k, v);
    const list = pick === "service" ? serviceIndex(hass) : pick === "path" ? pageIndex(hass) : pick === "value" || pick === "target" ? entityIndex(hass, b) : pick === "view" ? viewIndex(this.parts, t) : tileIndex(hass, b, this.rooms, this.chips, t, this.parts);
    this.index = { of: pick, list };
    return list;
  }

  private took(pick: Pick, ref: string | null): void {
    const at = this._at;
    if (pick === "view") {
      if (this.viewFor !== "tap") return this.took(this.viewFor, VIEW + ref!);
      // (a Home 3D that does not know the view's parts does nothing)
      this.set({ tap: { action: "none", view: ref } });
      return this.go(at);
    }
    if (pick === "add") return this.add(ref ?? { tap: { action: this.admin ? "service" : "navigate" } });
    const spec = at === null ? null : specOf(this.entries()[at] ?? "");
    if (!spec) return;
    const set = (change: Partial<Record<keyof TileSpec, unknown>>) => {
      this.set(change);
      this.go(at);
    };
    if (pick === "ref") {
      if (ref === spec.ref) return this.go(at);
      const next: TileSpec = ref ? about(spec, ref) : { ...spec, ref: undefined, attribute: spec.value ? spec.attribute : undefined, button: undefined, tap: ["navigate", "service"].includes(spec.tap?.action ?? "") ? spec.tap : { action: this.admin ? "service" : "navigate" } };
      this.save(
        this.entries().map((e, i) => (i === at ? next : e)),
        this.t("tiles_changed", { name: this.nameOf(next) }),
      );
      return this.go(at);
    }
    if (pick === "value") return set({ value: ref ?? undefined, attribute: undefined });
    if (pick === "icon") return set({ icon: ref ?? undefined });
    if (pick === "path") return set({ tap: { action: "navigate", target: ref } });
    if (pick === "service") return set({ tap: { ...spec.tap, action: "service", target: ref } });
    const { entity_id: _, ...rest } = spec.tap?.data ?? {};
    set({ tap: { ...spec.tap, data: ref ? { entity_id: ref, ...rest } : rest } });
  }

  private choose(pick: Pick) {
    const hass = this.hass!;
    const spec: TileSpec = pick === "add" || this._at === null ? {} : specOf(this.entries()[this._at] ?? "");
    const titles: Record<Pick, I18nKey> = { add: "tiles_add", ref: "tiles_about", value: "tiles_value", service: "item_action_perform_action", target: "tiles_target", path: "item_action_navigate", icon: "tiles_icon", view: "card_view_3d" };
    const find: I18nKey = pick === "service" ? "tiles_service_find" : pick === "path" ? "tiles_page_find" : pick === "icon" ? "icon_search" : "home_tile_find";
    const now = { add: null, ref: spec.ref ?? null, value: spec.value ?? null, service: spec.tap?.target, target: spec.tap?.data?.entity_id, path: spec.tap?.target, icon: spec.icon ?? null, view: this.viewFor === "tap" ? (spec.tap?.view ?? null) : spec.ref?.startsWith(VIEW) ? spec.ref.slice(VIEW.length) : null }[pick];
    const typed = this._q.trim();
    const row = (ref: string | null, sign: unknown, name: string, where: string) => {
      const on = pick !== "add" && (now ?? null) === ref;
      return html`<button class="row" role="option" aria-selected=${on ? "true" : "false"} @click=${() => this.took(pick, ref)}>${sign}<span>${name}</span>${where ? html`<small>${where}</small>` : nothing}${on ? icon(ICON.check, 18) : nothing}</button>`;
    };
    const found = pick === "icon" ? [] : this.found(pick, typed);
    const names = new Map(found.map((x) => [x, x.name ?? cleanName(hass, x.ref, { plan: this.building! })]));
    const nameOf = (x: Found) => names.get(x)!;
    const mdi = (name: string | null) => (name ? html`<ha-icon .icon=${`mdi:${name}`}></ha-icon>` : icon(ICON.scene, 22));
    const sign = (ref: string) => {
      if (pick === "service") return icon(ICON.play, 22);
      if (pick === "path") return icon(ICON.grid, 22);
      const part = this.byId.get(pick === "view" ? ref : ref.startsWith(VIEW) ? ref.slice(VIEW.length) : "");
      if (part) return icon(ICON[part.sign], 22);
      if (ref.includes(".")) return mdi(signOf(hass.states[ref]) ?? KINDS[ref.slice(0, ref.indexOf("."))] ?? "circle-medium");
      if (ref.startsWith("room:")) return icon(ICON.house, 22);
      if (SIGNS[ref]) return icon(ICON[SIGNS[ref]!], 22);
      const own = ref.startsWith("button:") ? this.building!.settings.buttons?.find((x) => `button:${x.id}` === ref)?.icon : this.chips.find((c) => CHIP + c.id === ref)?.icon;
      return mdi(own?.replace(/^mdi:/, "") || null);
    };
    return html`${this.header(this.t(titles[pick]), () => this.up())}
      <label class="field">${icon(ICON.search, 20)}<input type="search" autocomplete="off" autocapitalize="off" .value=${this._q} placeholder=${this.t(find)} aria-label=${this.t(find)} @input=${(e: Event) => (this._q = (e.target as HTMLInputElement).value)} @keydown=${(e: KeyboardEvent) => e.key === "Enter" && this.renderRoot.querySelector<HTMLElement>("[role=listbox] [role=option]")?.click()} /></label>
      <div class="scroll picks" role="listbox" aria-label=${this.t(titles[pick])}>
        ${pick === "icon" ? this.icons(typed, spec.icon) : nothing}
        ${pick === "icon"
          ? nothing
          : html`<div class="list">
              ${!typed && (pick === "add" || pick === "ref") ? html`<button class="row" role="option" aria-selected=${pick === "ref" && !spec.ref ? "true" : "false"} @click=${() => this.took(pick, null)}>${icon(ICON.scene, 22)}<span>${this.t("tiles_action")}</span><small>${this.t("tiles_action_hint")}</small></button>` : nothing}
              ${!typed && (pick === "add" || pick === "ref") && this.parts.length ? html`<button class="row" role="option" aria-selected=${spec.ref?.startsWith(VIEW) ? "true" : "false"} @click=${() => this.pickView(pick)}>${icon(ICON.house, 22)}<span>${this.t("card_view_3d")}</span><small>${this.t("tiles_view_hint")}</small>${icon(ICON.right, 16)}</button>` : nothing}
              ${!typed && pick === "value" ? row(null, nothing, this.t(spec.ref ? "tiles_value_own" : "chg_none"), "") : nothing} ${!typed && pick === "target" ? row(null, nothing, this.t("chg_none"), "") : nothing}
              ${pick === "path" && typed.startsWith("/") ? row(typed, sign(typed), typed, "") : nothing}
              ${found.map((x) => {
                const part = this.byId.get(pick === "view" ? x.ref : x.ref.startsWith(VIEW) ? x.ref.slice(VIEW.length) : "");
                if (part) return row(x.ref, sign(x.ref), nameOf(x), part.on === null && x.where !== this.t("card_view_3d") ? x.where : part.on === null ? "" : this.t(part.on ? "home_on" : "home_off"));
                const entity = x.ref.includes(".") && pick !== "service" && pick !== "path" ? x.ref : null;
                const tells = entity && (pick === "value" || /^(sensor|binary_sensor|weather|number|input_number|person|timer|counter)\./.test(entity));
                // two of one name in one place: only their ids tell them apart
                const twin = entity && found.some((y) => y !== x && nameOf(y) === nameOf(x) && y.where === x.where);
                return row(x.ref, sign(x.ref), nameOf(x), twin ? entity : tells ? stateWords(hass, entity) : x.where);
              })}
            </div>`}
      </div>`;
  }

  private found(pick: Pick, typed: string): Found[] {
    const all = this.list(pick);
    // (in their own order)
    if (pick === "view" && !typed) return [...all];
    return findIn(pick === "path" || pick === "view" || pick === "service" || typed ? all : all.some((x) => x.rank < 3) ? all : all.map((x) => ({ ...x, rank: 2 })), typed, ROWS);
  }

  private icons(typed: string, now: string | undefined) {
    if (!this._icons) void loadIcons().then((l) => (this._icons = l));
    const bare = bareIconName(typed);
    const list = filterIcons(this._icons ?? [], typed, 120).map((e) => e.name);
    const names = bare && !list.includes(bare) && /^[a-z0-9-]+$/.test(bare) ? [...list, bare] : list;
    return html`<div class="icons">
      ${typed ? nothing : html`<button class="auto" role="option" aria-selected=${now ? "false" : "true"} @click=${() => this.took("icon", null)}>${this.t("home_tile_auto")}</button>`}
      ${names.map((n) => html`<button role="option" aria-selected=${n === now ? "true" : "false"} aria-label=${n} title=${n} @click=${() => this.took("icon", n)}><ha-icon .icon=${`mdi:${n}`}></ha-icon></button>`)}
    </div>`;
  }

  protected render() {
    if (!this.hass || !this.building) return nothing;
    if (this._pick) return this.choose(this._pick);
    // one that was just added comes with the next plan
    return this._at !== null && this._at < this.entries().length ? this.one(this._at) : this.overview();
  }

  static styles = [
    tokens,
    menuCss,
    sheetCss,
    faceCss,
    css`
      :host {
        position: relative;
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-height: 0;
      }
      h2 {
        outline: none;
      }
      p.hint {
        margin: 0 4px;
        font-size: 0.875rem;
        line-height: 1.4;
        color: var(--fp3d-muted);
      }
      p.hint.bad {
        color: var(--fp3d-danger, #ff6b6b);
      }
      .last {
        padding-top: 8px;
        border-top: 1px solid var(--fp3d-line);
      }
      /* the message with Undo lies over the foot: the last row can be brought above it */
      :host(.phone) .scroll:not(.picks) {
        padding-bottom: 76px;
      }
      .picks .row small {
        overflow-wrap: anywhere;
      }
      /* the page keeps its height while the list gets shorter with each letter */
      .picks {
        min-height: min(26rem, 52vh);
      }
      /* the pages, as the first screen has them */
      .card-of-tiles {
        container-type: inline-size;
      }
      .all {
        position: relative;
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        user-select: none;
        -webkit-user-select: none;
      }
      .page {
        border-radius: 22px;
        background: color-mix(in srgb, var(--fp3d-text) 5%, var(--fp3d-chrome-solid));
        box-shadow: inset 0 0 0 1px var(--line);
      }
      .dots {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding-bottom: 4px;
      }
      .dots i {
        width: 5px;
        height: 5px;
        border-radius: 3px;
        background: color-mix(in srgb, var(--fp3d-text) 40%, transparent);
      }
      .dots .at {
        width: 14px;
        background: color-mix(in srgb, var(--fp3d-text) 75%, transparent);
      }
      .tile {
        z-index: 1;
      }
      .tile.ss {
        border-start-start-radius: 22px;
      }
      .tile.se {
        border-start-end-radius: 22px;
      }
      .tile.es {
        border-end-start-radius: 22px;
      }
      .tile.ee {
        border-end-end-radius: 22px;
      }
      .all .main {
        cursor: grab;
      }
      .all.one .main {
        cursor: pointer;
      }
      .tile .main:focus-visible {
        border-radius: 18px;
      }
      span.act {
        display: grid;
        place-items: center;
        box-sizing: border-box;
        pointer-events: none;
      }
      .bin {
        display: grid;
        place-items: center;
        background: var(--hover);
      }
      .bin svg {
        display: block !important;
      }
      /* why it is empty, whole: its cell has room for a second line */
      .gone .main small {
        height: auto;
      }
      .gone .main small span {
        white-space: normal;
      }
      .gone .main {
        opacity: 0.75;
      }
      /* the place a lifted tile goes to */
      .held {
        background: color-mix(in srgb, var(--fp3d-accent) 14%, transparent);
        box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--fp3d-accent) 60%, transparent);
      }
      .held > *,
      .landing > * {
        visibility: hidden;
      }
      .moving .main {
        cursor: grabbing;
      }
      .air {
        position: absolute;
        inset: 0;
        z-index: 3;
        pointer-events: none;
      }
      .ghost-tile {
        position: absolute;
        box-sizing: border-box;
        border: 0 !important;
        border-radius: 20px !important;
        background: color-mix(in srgb, var(--fp3d-text) 9%, var(--fp3d-chrome-solid)) !important;
        box-shadow:
          0 14px 34px rgba(0, 0, 0, 0.42),
          inset 0 0 0 1.5px var(--fp3d-accent);
        scale: 1.04;
      }
      .add {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        min-height: 64px;
        border: 2px dashed color-mix(in srgb, var(--fp3d-text) 28%, transparent);
        border-radius: 22px;
        color: var(--fp3d-text);
      }
      .add svg {
        color: var(--fp3d-accent);
      }
      .row.switch small {
        display: block;
        max-width: none;
        text-align: start;
        unicode-bidi: normal;
      }
      /* one tile */
      .mine {
        background: color-mix(in srgb, var(--fp3d-accent) 12%, transparent);
        box-shadow: inset 0 0 0 2px var(--fp3d-accent);
      }
      .other {
        opacity: 0.55;
      }
      .tools {
        display: flex;
        gap: 8px;
      }
      .tool {
        display: grid;
        place-items: center;
        min-width: 56px;
        min-height: 48px;
        padding: 0 18px;
        border-radius: 16px;
        background: var(--soft);
        font-weight: 600;
      }
      .tool:disabled {
        opacity: 0.35;
        cursor: default;
      }
      .tool.delete {
        margin-inline-start: auto;
        color: var(--fp3d-danger, #ff6b6b);
      }
      :host(:dir(rtl)) .tools svg {
        scale: -1 1;
      }
      .row.lead {
        flex-wrap: wrap;
      }
      .row.lead > span {
        flex: 0 0 auto;
        max-width: 100%;
      }
      .row.lead > b {
        flex: 1 1 8rem;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        min-width: 0;
        font-size: 1rem;
        font-weight: 600;
        text-align: end;
        overflow-wrap: anywhere;
      }
      .row:disabled {
        opacity: 0.6;
        cursor: default;
      }
      .row.text {
        flex-wrap: wrap;
        padding-inline-end: 4px;
      }
      .row.text > span {
        flex: 1 1 5rem;
      }
      .row.text :is(input, textarea) {
        flex: 2 1 10rem;
        min-width: 0;
        height: 46px;
        box-sizing: border-box;
        padding: 0 14px;
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        background: var(--soft);
        color: var(--fp3d-text);
        font: inherit;
        font-size: max(16px, 1rem);
      }
      .row.text textarea {
        height: auto;
        padding: 11px 14px;
        font-family: ui-monospace, monospace;
        font-size: max(14px, 0.875rem);
        resize: vertical;
      }
      .row.text :is(input, textarea):focus {
        outline: 2px solid var(--fp3d-accent) !important;
        outline-offset: -1px;
      }
      .fold svg {
        transition: rotate 0.15s;
      }
      .fold[aria-expanded="true"] svg {
        rotate: 90deg;
      }
      .row[aria-selected="true"] {
        background: var(--hover);
      }
      .list .row > ha-icon,
      .lead ha-icon {
        --mdc-icon-size: 22px;
        flex: none;
        width: 22px;
        height: 22px;
        color: var(--fp3d-muted);
      }
      .icons {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(52px, 1fr));
        gap: 6px;
      }
      .icons button {
        display: grid;
        place-items: center;
        min-height: 52px;
        border-radius: 14px;
        background: var(--soft);
      }
      .icons .auto {
        grid-column: 1 / -1;
        font-weight: 600;
      }
      .icons [aria-selected="true"] {
        box-shadow: inset 0 0 0 2px var(--fp3d-accent);
      }
      .icons ha-icon {
        --mdc-icon-size: 26px;
      }
      :host(:dir(rtl)) .row > svg:last-child {
        scale: -1 1;
      }
    `,
  ];
}

defineElement("h3d-tile-editor", Fp3dTileEditor);
