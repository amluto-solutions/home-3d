// The furniture library of the editor (#912): everything that can be placed, in groups (sofas, tables, lights ...), with
// a search over all of them, "Fits the room", a filter by pack, sizes and an order; a picture, the size and a star on
// every card. Variants of one thing (a bed in five widths, a corner sofa for the left and the right) fold into one card
// with chips. A card is pressed, or pulled into the plan or the 3D house (library-drag.ts: "library-drag").
// `layout`: "wide" has the groups as a list at the left, "narrow" (an open fold, a tablet) one column of cards, "row" (a
// phone's half sheet) the cards side by side; both have the groups as a menu. The logic (index, classification, families, search) lives in library-index.ts;
// this element only shows it. Pictures are drawn by the 3D bundle through the `thumb` callback and kept in the
// browser (thumbs.ts). Fires "library-add" {type, mirror} and "library-preview" {type, element} (type null = gone; only without card pictures),
// and "library-update" {types} from the badge of a card whose placed items have an update (#48, editors only).
// A search also names items of our packs that are not installed (#726, away-packs.ts), below what the library has:
// "library-add-pack" {pack, query, items?, partial} from their "Add this item" (with `items`, #777) and "Add the pack" buttons.

import { defineElement } from "../define.ts";
import { css, html, LitElement, nothing } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { activeFilters, cardsOf, GROUPS, groupForRoom, groupOf, searchLibrary, SIZES, sortEntries, SORTS, warmIndex, sizeText, type LibraryCard, type LibraryChip, type LibraryEntry, type LibraryFilter, type LibraryGroup, type LibrarySort, type Room, ROOMS } from "../library-index.ts";
import type { RoomSpace } from "../library-fit.ts";
import { lengthText, type LengthUnit } from "../units.ts";
import { uiIcon } from "../ui-icons.ts";
import { CardDrag } from "./library-drag.ts";
import { awayIndex, groupAway, NO_AWAY, searchAway, type AwayHits, type AwayPack, type NamedPack } from "../away-packs.ts";
import { packsWith } from "../pack-groups.ts";
import { ASK_ITEM, PACKS_SITE, packsSiteItem, packsSiteSearch } from "../pack-kinds.ts";
import { sameSet, updatesOnCard } from "../pack-updates.ts";
import { tokens } from "../styles.ts";
import { thumbFor } from "../thumbs.ts";

const RECENT_MAX = 10;
const PAGE = 24;
/** Items shown of a pack that is not installed; a button shows the rest. */
const AWAY_NAMES = 4;
const THUMB_PX = 96;
const STORE_FAV = "home3d.lib.fav";
const STORE_RECENT = "home3d.lib.recent";
const STORE_GROUP = "home3d.lib.group";
const STORE_SORT = "home3d.lib.sort";
const STORE_FITS = "home3d.lib.fits";
const STORE_FILTERS = "home3d.lib.filters";
const STORE_OWN = "home3d.lib.own";
/** The groups a person fills: the stars, and what was used last. */
const OWN_GROUPS = ["fav", "recent"] as const;
type Group = LibraryGroup | (typeof OWN_GROUPS)[number];
/** Groups whose name in the list is shorter than the kind's. */
const SHORT_NAMES: Partial<Record<Group, string>> = { fav: "lib_favorites", recent: "lib_recent", storage: "lib_group_storage", deco: "lib_group_deco", outdoor: "lib_group_outdoor" };

/** What a card picture is kept under: the item and its pack's release, so an updated pack gets its picture drawn again (#192). */
export const pictureKey = (e: Pick<LibraryEntry, "type" | "packRelease">): string => `${e.type}|${e.packRelease}`;

type Translate = (key: string, vars?: Record<string, string | number>) => string;

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // no storage: the choice lives for this page
  }
}

/** How many recently used items of packs that are not installed are remembered next to the shown ones. */
const RECENT_AWAY_MAX = 30;

/**
 * The recently used items after one was picked: the last ten the library has, and next to them those of packs that are
 * not installed now (#720): they are not shown, and come back in their place with their pack.
 */
export function withRecent(key: string, recent: readonly string[], known: ReadonlySet<string>): string[] {
  let shown = 0;
  let away = 0;
  return [key, ...recent.filter((k) => k !== key)].filter((k) => (k === key || known.has(k) ? ++shown <= RECENT_MAX : ++away <= RECENT_AWAY_MAX));
}

/** A stored list of library keys (favourites, recent). */
function storedKeys(key: string): string[] {
  const list = load<unknown>(key, []);
  return Array.isArray(list) ? list.filter((k): k is string => typeof k === "string") : [];
}

export class FurnitureLibrary extends LitElement {
  static properties = {
    entries: { attribute: false },
    language: { attribute: false },
    roomHint: { attribute: false },
    admin: { type: Boolean },
    lite: { type: Boolean },
    t: { attribute: false },
    thumb: { attribute: false },
    updates: { attribute: false },
    kits: { attribute: false },
    // (a function of the editor's render: a new one each time says nothing new)
    names: { attribute: false, hasChanged: () => false },
    start: { attribute: false },
    _away: { state: true },
    _awayAll: { state: true },
    _own: { state: true },
    _top: { state: true },
    layout: { reflect: true },
    unit: { attribute: false },
    space: { attribute: false },
    armed: { attribute: false },
    swap: { attribute: false },
    _query: { state: true },
    _group: { state: true },
    _found: { state: true },
    _sort: { state: true },
    _size: { state: true },
    _fits: { state: true },
    _room: { state: true },
    _electric: { state: true },
    _light: { state: true },
    _outdoor: { state: true },
    _live: { state: true },
    _pack: { state: true },
    _fav: { state: true },
    _recent: { state: true },
    _thumbs: { state: true },
    _shown: { state: true },
    _limit: { state: true },
    _filtersOpen: { state: true },
    _status: { state: true },
  };

  /** Everything the library offers (from buildIndex). */
  declare entries: LibraryEntry[];
  declare language: string;
  declare layout: "wide" | "narrow" | "row";
  declare unit: LengthUnit;
  /** What fits between the walls of the open room ("Fits the room"); null: no room is open. */
  declare space: RoomSpace | null;
  /** The furniture type of the card in hand, waiting for a tap on its place. */
  declare armed: string | null;
  /** The furniture type of the item that a card will take the place of: the library is open at its group for that long. */
  declare swap: string | null;
  /** The group looked into meanwhile; the one chosen by hand before stays kept. */
  private swapGroup: Group | null = null;
  /** The room kind of the room open in the editor: its items come first, and the library opens with its group. */
  declare roomHint: Room | null;
  declare admin: boolean;
  /** Weak device: no pictures on the cards (the hover preview stays). */
  declare lite: boolean;
  declare t: Translate;
  /** Draws an item's picture (a data URL) or gives null; the library asks once per item and release. */
  declare thumb: ((entry: LibraryEntry) => Promise<string | null>) | null;
  /** The furniture types of placed items with an update (#48): their cards offer it to editors. */
  declare updates: ReadonlySet<string>;
  /** The kits an editor can build with (#595): "My furniture" offers them, as "library-kit" {kit} (and {kit, item} on a kit item's card). */
  declare kits: readonly { id: string; icon: string }[] | null;
  /** Asks Home Assistant for the items of packs that are not installed, by name (#726); null: the search leaves them out. */
  declare names: (() => Promise<NamedPack[]>) | null;
  /** The search to open with: the one "Add pack" was pressed in; `added`: its pack is in now, and the results take the focus. */
  declare start: { query: string; added?: boolean } | null;
  /** The search entries of packs that are not installed, once somebody searched. */
  private declare _away: LibraryEntry[];
  /** The packs the library has items of. */
  private installed: ReadonlySet<string> = new Set();
  /** The furniture types in the library. */
  private here: ReadonlySet<string> = new Set();
  /** The installed packs in `_away`: they are here in part (#777). */
  private left: ReadonlySet<string> = new Set();
  /** The packs whose hits all show. */
  private declare _awayAll: ReadonlySet<string>;
  /** "Only packs I have": the library says nothing of other packs; kept on this device. */
  private declare _own: boolean;
  /** What other packs have shows over the cards. */
  private declare _top: boolean;
  /** Nothing can be added (the website's demo): the finds are links to the packs site. */
  private see = false;
  /** An item of a pack that is here in part was asked for: the focus goes on when it is in the library. */
  private awaited = false;
  /** Those installed when `_away` was asked for, with the language; null: not asked yet. */
  private awayFor: { language: string; installed: ReadonlySet<string>; here: ReadonlySet<string> } | null = null;
  private declare _query: string;
  private declare _room: Room | null;
  private declare _electric: boolean;
  private declare _light: boolean;
  private declare _outdoor: boolean;
  /** Only items with live parts (✨, #466). */
  private declare _live: boolean;
  /** The pack the library is narrowed to (its id), or null for all (#109). */
  private declare _pack: string | null;
  /** The group chosen by hand (remembered per device); null: the open room's. */
  private declare _group: Group | null;
  /** The group a search is narrowed to; null: a search looks in all of them. */
  private declare _found: Group | null;
  private declare _sort: LibrarySort;
  /** Which of SIZES; -1: any. */
  private declare _size: number;
  private declare _fits: boolean;
  private declare _fav: string[];
  private declare _recent: string[];
  private declare _thumbs: Map<string, string>;
  /** The variant whose picture a family card shows (its first key -> the variant's key), set by hovering a chip. */
  private declare _shown: Map<string, string>;
  /** How many cards show; more come as the end of the list comes into view. */
  private declare _limit: number;
  /** The filter drawer (room, pack, toggles) is open; remembered per device, closed by default (#300). */
  private declare _filtersOpen: boolean;
  /** The "N results" line a screen reader hears, set a moment after the query or a filter changed. */
  private declare _status: string;
  private resultText = "";
  private filterKey = "";
  private announcedKey: string | null = null;
  private statusTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly drag = new CardDrag(this);
  private observer: IntersectionObserver | null = null;
  private observed = new WeakSet<Element>();
  private wanted = new Set<string>();
  private drawing = 0;
  private warmTimer: ReturnType<typeof setTimeout> | undefined;
  private queue: LibraryEntry[] = [];

  constructor() {
    super();
    this.entries = [];
    this.language = "en";
    this.roomHint = null;
    this.admin = true;
    this.lite = ((navigator as { hardwareConcurrency?: number }).hardwareConcurrency ?? 4) <= 2 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 4) <= 2;
    this.t = (k) => k;
    this.thumb = null;
    this.updates = new Set();
    this.kits = null;
    this.names = null;
    this.start = null;
    this._away = [];
    this._awayAll = new Set();
    this._own = load<boolean>(STORE_OWN, false) === true;
    this._top = false;
    this._query = "";
    this._room = null;
    this._electric = false;
    this._light = false;
    this._outdoor = false;
    this._live = false;
    this._pack = null;
    this.layout = "wide";
    this.unit = "metric";
    this.space = null;
    this.armed = null;
    this.swap = null;
    const group = load<Group | null>(STORE_GROUP, null);
    this._group = group && ([...OWN_GROUPS, ...GROUPS] as string[]).includes(group) ? group : null;
    this._found = null;
    const sort = load<LibrarySort>(STORE_SORT, "best");
    this._sort = SORTS.includes(sort) ? sort : "best";
    this._size = -1;
    this._fits = load<boolean>(STORE_FITS, true) !== false;
    this._fav = storedKeys(STORE_FAV);
    this._recent = storedKeys(STORE_RECENT);
    this._thumbs = new Map();
    this._shown = new Map();
    this._limit = PAGE;
    this._filtersOpen = load<boolean>(STORE_FILTERS, false) === true;
    this._status = "";
  }

  willUpdate(changed: Map<string, unknown>): void {
    if (changed.has("start") && this.start) {
      this._query = this.start.query;
      // said to a screen reader too, unlike the results a library opens with
      if (this.start.added) this.announcedKey = "";
    }
    // (the list may come after the item it is opened for)
    if (changed.has("swap") || (changed.has("entries") && this.swap && !this.swapGroup)) {
      const now = this.swap && this.entries.find((e) => e.type === this.swap);
      this.swapGroup = now ? groupOf(now.kind) : null;
      this._query = "";
      this._found = null;
      this._limit = PAGE;
    }
    if (changed.has("entries")) {
      this.installed = new Set(this.entries.flatMap((e) => (e.pack ? [e.pack] : [])));
      this.here = new Set(this.entries.map((e) => e.type));
    }
    if (["_query", "_group", "_found", "_sort", "_size", "_fits", "_room", "_pack", "_electric", "_light", "_outdoor", "_live"].some((k) => changed.has(k))) this._limit = PAGE;
    if (["_query", "_group", "_found", "swap"].some((k) => changed.has(k))) this._top = false;
    if (changed.has("entries")) {
      // the search's index is worked out while nothing is typed yet, not on the first letter (#131)
      clearTimeout(this.warmTimer);
      const entries = this.entries;
      // in short slices, so a slow tablet never stalls on it
      const warm = (from: number) => {
        const end = Math.min(entries.length, from + 200);
        warmIndex(entries.slice(from, end));
        if (end < entries.length) this.warmTimer = setTimeout(() => warm(end), 0);
      };
      this.warmTimer = setTimeout(() => warm(0), 300);
      // a pack that is gone (removed) no longer narrows anything
      if (this._pack && !this.entries.some((e) => e.pack === this._pack)) this._pack = null;
      // packs changed: forget pictures of items that are gone and start over with the queue. Favourites and recently
      // used items of a pack that is not there stay in their lists: render shows only what the library has (#720)
      this.queue = [];
      this.resetPictures(this.entries);
    }
  }

  /**
   * Packs changed (#192): pictures of items that are gone, or of a pack release that was replaced, are dropped,
   * and items that were queued but never drawn are asked for again (they would otherwise stay "wanted" for good).
   */
  resetPictures(entries: readonly LibraryEntry[]): void {
    const known = new Set(entries.map(pictureKey));
    this._thumbs = new Map([...this._thumbs].filter(([k]) => known.has(k)));
    this.wanted = new Set([...this.wanted].filter((k) => this._thumbs.has(k)));
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.warmTimer);
    clearTimeout(this.statusTimer);
    this.observer?.disconnect();
    this.observer = null;
    this.drag.stop();
  }

  /** The first search asks for the names of what is not installed; so does the first one after a pack was removed, one
   * came in part, or an item was taken out (#777). */
  private askAway(): void {
    if (!this.names || this._own || !(this._query.trim() || this._top)) return;
    const last = this.awayFor;
    if (last && last.language === this.language && sameSet(last.installed, this.installed) && [...last.here].every((type) => this.here.has(type))) return;
    const asked = (this.awayFor = { language: this.language, installed: this.installed, here: this.here });
    this.names()
      .then((packs) => {
        if (this.awayFor !== asked) return;
        this.left = new Set(packs.filter((p) => p.partial).map((p) => p.id));
        this.see = packs.some((p) => p.see);
        this._away = awayIndex(packs, this.language, (k) => this.t(`lib_kind_${k}`));
      })
      // an older Home Assistant side, or no connection to it: the search shows what is installed, as before
      .catch(() => {
        if (this.awayFor === asked) this._away = [];
      });
  }

  updated(changed: Map<string, unknown>): void {
    this.askAway();
    if (this.awaited && changed.has("entries")) {
      this.awaited = false;
      this.renderRoot.querySelector<HTMLElement>(".fp3d-lc-main")?.focus();
    }
    if (changed.has("start") && this.start?.added) this.renderRoot.querySelector<HTMLElement>(".fp3d-lc-main")?.focus();
    // "N results" for a screen reader, a moment after the query or a filter changed (not on every re-render)
    const key = `${this._query.trim()}|${this.filterKey}`;
    if (this.announcedKey === null) this.announcedKey = key;
    else if (key !== this.announcedKey) {
      this.announcedKey = key;
      clearTimeout(this.statusTimer);
      this.statusTimer = setTimeout(() => (this._status = this.resultText), 500);
    }
    // another list starts at its top
    if (changed.has("_limit") || changed.has("swap") || changed.has("_group") || changed.has("_found") || changed.has("_query")) if (this._limit === PAGE) this.renderRoot.querySelector<HTMLElement>(".fp3d-lib-list")?.scrollTo?.(0, 0);
    if (this.lite || !this.thumb) return;
    this.observer ??= new IntersectionObserver(
      (hits) => {
        for (const h of hits) {
          if (!h.isIntersecting) continue;
          if (h.target.classList.contains("fp3d-lib-more")) {
            this._limit += PAGE;
            continue;
          }
          const entry = this.byKey.get((h.target as HTMLElement).dataset.key ?? "");
          if (entry) this.want(entry);
        }
      },
      { root: null, rootMargin: "200px" },
    );
    const more = this.renderRoot.querySelector(".fp3d-lib-more");
    if (more) {
      this.observer.unobserve(more);
      this.observer.observe(more);
    }
    const byKey = this.byKey;
    for (const el of this.renderRoot.querySelectorAll<HTMLElement>(".fp3d-lc-pic[data-key]")) {
      // a new card: the observer reports it once it is laid out (in view or not)
      if (!this.observed.has(el)) {
        this.observed.add(el);
        this.observer.observe(el);
        continue;
      }
      const entry = byKey.get(el.dataset.key ?? "");
      if (!entry || this._thumbs.has(pictureKey(entry)) || this.wanted.has(pictureKey(entry))) continue;
      // a card still without its picture: asked again if it is in view; observing it anew reports that after the next
      // layout, where measuring it here forced a layout of every new card on each keystroke (#131)
      this.observer.unobserve(el);
      this.observer.observe(el);
    }
  }

  private get byKey(): Map<string, LibraryEntry> {
    return new Map(this.entries.map((e) => [e.key, e]));
  }

  /**
   * A family card shows the picture of the variant under the pointer (a sofa in five widths, a corner for the
   * left or the right): its picture is drawn on demand. Without card pictures the big preview shows it instead.
   */
  private showVariant(cardKey: string, entry: LibraryEntry | null, el: HTMLElement | null): void {
    if (this.lite || !this.thumb) {
      this.preview(entry?.type ?? null, el);
      return;
    }
    const next = new Map(this._shown);
    if (entry) next.set(cardKey, entry.key);
    else next.delete(cardKey);
    this._shown = next;
    if (entry) this.want(entry);
  }

  /** Asks for an item's picture once; at most two are drawn at a time so the editor stays smooth. */
  private want(entry: LibraryEntry): void {
    const pic = pictureKey(entry);
    if (this._thumbs.has(pic) || this.wanted.has(pic)) return;
    this.wanted.add(pic);
    this.queue.push(entry);
    this.drain();
  }

  private drain(): void {
    while (this.drawing < 2 && this.queue.length) {
      const entry = this.queue.shift()!;
      this.drawing++;
      const pic = pictureKey(entry);
      // (2: in real colours)
      const key = `${pic}|${THUMB_PX}|2`;
      thumbFor(key, () => (this.thumb ? this.thumb(entry) : Promise.resolve(null)))
        .then((url) => {
          if (url) {
            const next = new Map(this._thumbs);
            next.set(pic, url);
            this._thumbs = next;
          } else this.wanted.delete(pic);
        })
        .catch(() => this.wanted.delete(pic))
        .finally(() => {
          this.drawing--;
          this.drain();
        });
    }
  }

  private used(entry: LibraryEntry): void {
    this._recent = withRecent(entry.key, this._recent, new Set(this.entries.map((e) => e.key)));
    save(STORE_RECENT, this._recent);
  }

  private pick(entry: LibraryEntry): void {
    if (!this.admin) return;
    this.used(entry);
    this.dispatchEvent(new CustomEvent("library-add", { detail: { type: entry.type, mirror: !!entry.mirror }, bubbles: true, composed: true }));
  }

  private preview(type: string | null, element: HTMLElement | null): void {
    // the cards show their pictures: the big preview stays only on devices without them
    if (!this.lite) return;
    this.dispatchEvent(new CustomEvent("library-preview", { detail: { type, element }, bubbles: true, composed: true }));
  }

  private toggleFav(key: string): void {
    this._fav = this._fav.includes(key) ? this._fav.filter((k) => k !== key) : [...this._fav, key];
    save(STORE_FAV, this._fav);
  }

  private setQuery(value: string): void {
    // a search looks in every group, until one is pressed; what was open before is back when it ends
    if (!!this._query.trim() !== !!value.trim()) this._found = null;
    this._query = value;
  }

  /** The group whose cards show; null: a search over all of them. */
  private get group(): Group | null {
    if (this._query.trim()) return this._found;
    if (this.swapGroup) return this.swapGroup;
    if (this._group) return this._group;
    const own = groupForRoom(this.roomHint);
    return this.entries.some((e) => groupOf(e.kind) === own) ? own : ((this.entries[0] && groupOf(this.entries[0].kind)) ?? own);
  }

  private setGroup(group: Group | null): void {
    if (this._query.trim()) this._found = group === this._found ? null : group;
    else if (group && this.swapGroup) {
      this.swapGroup = group;
      this._limit = PAGE;
      this.requestUpdate("_group");
    } else if (group) save(STORE_GROUP, (this._group = group));
  }

  private groupName(g: Group): string {
    return this.t(SHORT_NAMES[g] ?? `lib_kind_${g}`);
  }

  /** The groups there is something in; the person's own two always, "My furniture" also where kits can be built. */
  private groups(): Group[] {
    const has = new Set<string>(this.entries.map((e) => groupOf(e.kind)));
    if (this.kits?.length && this.admin) has.add("mine");
    return [...OWN_GROUPS, ...GROUPS.filter((g) => has.has(g))];
  }

  private setFiltersOpen(open: boolean): void {
    this._filtersOpen = open;
    save(STORE_FILTERS, open);
  }

  private setFits(on: boolean): void {
    save(STORE_FITS, (this._fits = on));
  }

  /** The filter the cards show: the typed words and the chips. */
  get filter(): LibraryFilter {
    return { query: this._query, room: this._room, near: this.roomHint, electric: this._electric, light: this._light, outdoor: this._outdoor, live: this._live, pack: this._pack, size: SIZES[this._size] ?? null, space: this._fits ? this.space : null };
  }

  /** The chips that are switched on. */
  get activeFilters(): LibraryChip[] {
    return activeFilters(this.filter);
  }

  /** "Clear filters": everything off, all rooms and all sizes; the typed words and the group stay. */
  clearFilters(): void {
    this._room = null;
    this._pack = null;
    this._size = -1;
    if (this._fits && this.space) this.setFits(false);
    this._electric = this._light = this._outdoor = this._live = false;
  }

  /** A chip that opens the device's own list of choices: works with a finger, a mouse and a keyboard. */
  private menu(o: { name: string; label: string; on: boolean; value: string; options: (readonly [string, string])[]; pick: (value: string) => void }) {
    return html`<label class="fp3d-lib-pill fp3d-lib-menu ${o.on ? "on" : ""}">
      <span aria-hidden="true">${o.label}</span>${uiIcon("down")}
      <select aria-label=${o.name} @change=${(e: Event) => {
        const el = e.target as HTMLSelectElement;
        const value = el.value;
        // what the chip shows is what was chosen, not what was pressed
        el.value = o.value;
        o.pick(value);
      }}>
        ${o.options.map(([value, text]) => html`<option value=${value} ?selected=${value === o.value}>${text}</option>`)}
      </select>
    </label>`;
  }

  private sizeName(i: number): string {
    const m = (v: number) => lengthText(v, this.unit, (x) => `${Math.round(x * 100)} cm`);
    const range = SIZES[i];
    if (!range) return this.t("lib_size");
    return range[1] === Infinity ? this.t("lib_size_over", { n: m(range[0]) }) : this.t("lib_size_to", { n: m(range[1]) });
  }

  private setOwn(on: boolean): void {
    save(STORE_OWN, (this._own = on));
    this._top = false;
  }

  /** "Only packs I have": for somebody who wants no new packs. */
  private ownSwitch() {
    if (!this.names || !this.admin) return nothing;
    return html`<label class="fp3d-lib-pill fp3d-lib-own"><input type="checkbox" .checked=${this._own} @change=${(e: Event) => this.setOwn((e.target as HTMLInputElement).checked)} /><span>${this.t("lib_only_own")}</span></label>`;
  }

  /** Opens or closes it. */
  private setTop(on: boolean): void {
    this._top = on;
    // (closed from further down, the cards are in sight again)
    if (!on) this.renderRoot.querySelector<HTMLElement>(".fp3d-lib-list")?.scrollTo?.(0, 0);
  }

  /** The line over the cards: how much there is in packs that are not installed. A press shows it there, over the cards. */
  private awayLine(words: string) {
    return html`<button class="fp3d-lib-jump" aria-expanded=${this._top} @click=${() => this.setTop(!this._top)}>${words} ${uiIcon("down")}</button>`;
  }

  /** ... of a group. */
  private groupLine(group: LibraryGroup, found: number) {
    // (opened it counts what it found, with what was left out of a pack)
    const n = found || packsWith(group, this.installed);
    return n ? this.awayLine(`${this.t("lib_group_away")}: ${n === 1 ? this.t("lib_group_away_one") : this.t("lib_group_away_n", { n })}`) : nothing;
  }

  private groupMenu(group: Group | null) {
    const searching = !!this._query.trim();
    return this.menu({
      name: this.t("lib_groups"),
      label: group ? this.groupName(group) : this.t("lib_group_all"),
      on: false,
      value: group ?? "",
      options: [...(searching ? [["", this.t("lib_group_all")] as const] : []), ...this.groups().map((g) => [g, this.groupName(g)] as const)],
      pick: (v) => (v ? this.setGroup(v as Group) : (this._found = null)),
    });
  }

  private packMenu() {
    const packs = this.packList();
    if (!packs.size && !this.admin) return nothing;
    return this.menu({
      name: this.t("lib_pack_label"),
      label: (this._pack && packs.get(this._pack)) || this.t("lib_pack_all"),
      on: !!this._pack,
      value: this._pack ?? "",
      options: [["", this.t("lib_pack_all")], ...packs, ...(this.admin ? [["+", `+ ${this.t("pb_tab_browse")}`] as const] : [])],
      pick: (v) => (v === "+" ? this.dispatchEvent(new CustomEvent("library-browse", { bubbles: true, composed: true })) : (this._pack = v || null)),
    });
  }

  private sizeMenu() {
    return this.menu({
      name: this.t("lib_size"),
      label: this.sizeName(this._size),
      on: this._size >= 0,
      value: String(this._size),
      options: [["-1", this.t("lib_size_any")], ...SIZES.map((_, i) => [String(i), this.sizeName(i)] as const)],
      pick: (v) => (this._size = Number(v)),
    });
  }

  private sortMenu() {
    return this.menu({
      name: this.t("lib_sort"),
      label: this.t(`lib_sort_${this._sort}`),
      on: false,
      value: this._sort,
      options: SORTS.map((s) => [s, this.t(`lib_sort_${s}`)] as const),
      pick: (v) => save(STORE_SORT, (this._sort = v as LibrarySort)),
    });
  }

  render() {
    const t = this.t;
    const filter = this.filter;
    const wide = this.layout === "wide";
    const slim = this.layout === "narrow";
    const found = searchLibrary(this.entries, filter);
    const searching = this._query.trim().length > 0;
    const group = this.group;
    const own = group === "fav" ? this._fav : group === "recent" ? this._recent : null;
    const inGroup = (list: readonly LibraryEntry[]): LibraryEntry[] => {
      if (!group) return [...list];
      if (!own) return list.filter((e) => groupOf(e.kind) === group);
      // the stars and the last used ones in the order they were made, with and without a search
      const byKey = new Map(list.map((e) => [e.key, e]));
      return own.map((k) => byKey.get(k)).filter((e): e is LibraryEntry => !!e);
    };
    const hits = sortEntries(inGroup(found.hits), this._sort, this.language);
    // a star stands on one item, so its own list folds nothing together
    const cards = own ? hits.map((e): LibraryCard => ({ key: e.key, label: e.label, kind: e.kind, rooms: e.rooms, entries: [e] })) : cardsOf(hits);
    const some = searching ? new Set(found.hits.map((e) => groupOf(e.kind))) : null;
    const active = activeFilters(filter).filter((c) => c !== "pack");
    const chipName = (c: LibraryChip) => (c === "room" ? t(`lib_room_${this._room}`) : t(`lib_chip_${c}`));
    const n = active.length;
    const open = this._filtersOpen;
    const q = this._query.trim();
    // a group says how many packs have more for it; not while something narrows the list
    const plain = !searching && !own && group && group !== "mine" && !this._own && !this.swapGroup && !!this.names && this.admin && !activeFilters(filter).length ? (group as LibraryGroup) : null;
    const more = plain && this._top ? groupAway(this._away, plain, this.language, this.installed, this.left, this.here) : null;
    const away = this._own ? NO_AWAY : (more ?? searchAway(this._away, filter, this.installed, found.hits, this.left, this.here));
    const results = (count: number) => (count === 1 ? t("lib_results_one") : t("lib_results", { n: count }));
    this.resultText = `${results(hits.length)}${away.count ? `. ${t("lib_away")}: ${results(away.count)}` : ""}`;
    // (the names of what is not installed may come a moment after the search)
    this.filterKey = JSON.stringify([filter, away.count, group]);
    const hidden = hits.length ? 0 : inGroup(searchLibrary(this.entries, { query: this._query, room: null, electric: false, light: false, outdoor: false }).hits).length;
    const limit = this._limit;
    const others = away.count ? this.awaySection(away, results, more && plain ? t("lib_group_away_head", { group: this.groupName(plain) }) : t("lib_away")) : nothing;
    return html`${wide
        ? html`<nav class="fp3d-lib-groups" aria-label=${t("lib_groups")}>
            ${this.groups().map((g) => html`<button aria-pressed=${g === group} class=${some && !OWN_GROUPS.includes(g as never) && !some.has(g as LibraryGroup) ? "fp3d-lib-none" : ""} @click=${() => this.setGroup(g)}>${this.groupName(g)}</button>`)}
          </nav>`
        : nothing}
      <div class="fp3d-lib-main">
      <div class="fp3d-lib-top">
        <div class="fp3d-lib-bar">
          <input
            class="fp3d-search"
            type="search"
            aria-label=${t("lib_search_label")}
            placeholder=${slim ? t("find") : t(!this.names || !this.admin ? "furniture_search" : this._own ? "lib_search_own" : "lib_search_all")}
            .value=${this._query}
            @input=${(e: Event) => this.setQuery((e.target as HTMLInputElement).value)}
            @keydown=${(e: KeyboardEvent) => {
              if (e.key === "Escape") this.setQuery("");
            }}
          />
          <slot name="end"></slot>
        </div>
        <div class="fp3d-lib-pills">
          ${this.space ? html`<button class="fp3d-lib-pill ${this._fits ? "on" : ""}" aria-pressed=${this._fits} aria-label=${t("lib_fits")} title=${t("lib_fits_hint")} @click=${() => this.setFits(!this._fits)}>${t(slim ? "lib_fits_short" : "lib_fits")}</button>` : nothing}
          ${wide ? nothing : this.groupMenu(group)} ${this.packMenu()} ${this.ownSwitch()} ${slim ? nothing : html`${this.sizeMenu()} ${this.sortMenu()}`}
          <button class="fp3d-lib-pill fp3d-lib-filterbtn ${n || (slim && this._size !== -1) ? "on" : ""}" aria-label=${t("lib_filters_btn")} title=${t("lib_filters_btn")} aria-expanded=${open} aria-controls="fp3d-lib-filters" @click=${() => this.setFiltersOpen(!open)}>
            ${uiIcon("sliders")}${n ? html` <span class="fp3d-lib-badge">${n}</span>` : nothing}
          </button>
        </div>
        <div id="fp3d-lib-filters" class="fp3d-lib-drawer" ?hidden=${!open}>
          ${slim ? html`<div class="fp3d-lib-pills">${this.sizeMenu()} ${this.sortMenu()}</div>` : nothing}
          <label class="fp3d-lib-sel"
            ><span>${t("lib_room_label")}</span>
            <select @change=${(e: Event) => (this._room = ((e.target as HTMLSelectElement).value || null) as Room | null)}>
              <option value="" ?selected=${this._room === null}>${t("lib_room_all")}</option>
              ${ROOMS.map((r) => html`<option value=${r} ?selected=${this._room === r}>${t(`lib_room_${r}`)}</option>`)}
            </select></label
          >
          <div class="fp3d-lib-chips" role="group" aria-label=${t("lib_toggles_label")}>
            <button class="fp3d-chip fp3d-chip-f ${this._electric ? "on" : ""}" aria-pressed=${this._electric} @click=${() => (this._electric = !this._electric)}><span aria-hidden="true">⚡</span> ${t("lib_chip_electric")}</button>
            <button class="fp3d-chip fp3d-chip-f ${this._light ? "on" : ""}" aria-pressed=${this._light} @click=${() => (this._light = !this._light)}><span aria-hidden="true">💡</span> ${t("lib_chip_light")}</button>
            <button class="fp3d-chip fp3d-chip-f ${this._outdoor ? "on" : ""}" aria-pressed=${this._outdoor} @click=${() => (this._outdoor = !this._outdoor)}><span aria-hidden="true">🌳</span> ${t("lib_chip_outdoor")}</button>
            ${this.entries.some((e) => e.live)
              ? html`<button class="fp3d-chip fp3d-chip-f ${this._live ? "on" : ""}" aria-pressed=${this._live} title=${t("lib_live_hint")} @click=${() => (this._live = !this._live)}><span aria-hidden="true">✨</span> ${t("lib_chip_live")}</button>`
              : nothing}
          </div>
        </div>
        ${active.length
          ? html`<div class="fp3d-lib-active">
              <span>${active.map(chipName).join(" · ")}</span>
              <button class="fp3d-lib-clear" @click=${() => this.clearFilters()}>${t("lib_clear_filters")}</button>
            </div>`
          : nothing}
      </div>
      <div class="fp3d-lib-sr" role="status" aria-live="polite">${this._status}</div>
      <div class="fp3d-lib-list">
        ${plain ? this.groupLine(plain, more?.packs.length ?? 0) : searching && away.count && cards.length ? this.awayLine(t("lib_away_jump", { n: away.count })) : nothing}
        ${this._top && (plain || cards.length) ? others : nothing}
        ${!hits.length
          ? html`<div class="fp3d-lib-empty">
              ${group === "mine" && !q && !hidden ? nothing : html`<p class="fp3d-lib-hint">${q ? (away.count ? t("lib_away_only", { q }) : t("lib_no_match", { q })) : hidden || !own ? t("furniture_search_none") : t(group === "fav" ? "lib_fav_none" : "lib_recent_none")}</p>`}
              ${hidden
                ? html`<p class="fp3d-lib-hint">${t("lib_hidden_by_filters", { n: hidden })}</p>
                    <button class="fp3d-lib-clear fp3d-lib-clear-big" @click=${() => this.clearFilters()}>${t("lib_clear_filters")}</button>`
                : nothing}
              ${searching && !hidden && !away.count && this.names && this.admin
                ? this._own
                  ? html`<p class="fp3d-lib-hint">${t("lib_only_own_off")}</p>
                      <button class="fp3d-lib-clear fp3d-lib-clear-big" @click=${() => this.setOwn(false)}>${t("lib_only_own_show")}</button>`
                  : html`<p class="fp3d-lib-links">
                      <a href=${packsSiteSearch(q)} target="_blank" rel="noopener noreferrer">${t("lib_none_site", { site: PACKS_SITE })}</a>
                      <a href=${ASK_ITEM} target="_blank" rel="noopener noreferrer">${t("lib_none_ask")}</a>
                    </p>`
                : nothing}
            </div>`
          : nothing}
        ${group === "mine" ? this.kitRow(searching) : nothing}
        <div class="fp3d-lib-grid">
          ${repeat(cards.slice(0, limit), (c) => c.key, (c) => this.card(c))}
          ${cards.length > limit ? html`<button class="fp3d-lib-more" @click=${() => (this._limit = limit + PAGE * 2)}>${t("lib_more", { n: cards.length - limit })}</button>` : nothing}
        </div>
        ${found.cut ? html`<p class="fp3d-lib-hint">${t("lib_keep_typing", { n: found.cut })}</p>` : nothing}
        ${this._top && (plain || cards.length) ? nothing : others}
      </div>
      </div>`;
  }

  /** What the search finds in packs that are not installed (#726): a box per pack, to add one item or the pack (#777). */
  private awaySection(away: AwayHits, results: (count: number) => string, head: string) {
    const t = this.t;
    const all = (p: AwayPack) => this._awayAll.has(p.id) || p.hits.length <= AWAY_NAMES + 1;
    return html`<h4 class="fp3d-lib-head" tabindex="-1">${head} <span class="fp3d-lib-count">${away.count}</span></h4>
      <ul class="fp3d-lib-away">
              ${away.packs.map(
                (p) => html`<li>
                  <b>${p.name}</b> <span class="fp3d-lib-away-count">${results(p.hits.length)}</span>
                  <ul>
                    ${(all(p) ? p.hits : p.hits.slice(0, AWAY_NAMES)).map(
                      ({ name, ids }) => html`<li>
                        <span>${name}</span>
                        ${this.see ? html`<a class="fp3d-lib-away-add" href=${packsSiteItem(p.id, ids[0])} target="_blank" rel="noopener noreferrer" aria-label="${t("lib_away_see")}: ${name}">${t("lib_away_see")}</a>` : this.admin ? html`<button class="fp3d-lib-away-add" aria-label="${t("lib_away_item")}: ${name}" @click=${() => this.addAway(p, ids)}>${t("lib_away_item")}</button>` : nothing}
                      </li>`,
                    )}
                  </ul>
                  ${all(p) ? nothing : html`<button class="fp3d-lib-away-more" @click=${() => (this._awayAll = new Set([...this._awayAll, p.id]))}>${t("lib_more", { n: p.hits.length - AWAY_NAMES })}</button>`}
                  ${this.admin && !this.see && p.items > 1 ? html`<button class="fp3d-lib-away-more" aria-label="${t("lib_away_pack", { n: p.items })}: ${p.name}" @click=${() => this.addAway(p)}>${p.partial ? t("pi_add_all") : t("lib_away_pack", { n: p.items })}</button>` : nothing}
                </li>`,
              )}
            </ul>`;
  }

  private addAway(p: AwayPack, items?: string[]): void {
    this.awaited = p.partial;
    this.dispatchEvent(new CustomEvent("library-add-pack", { detail: { pack: p.id, query: this._query, partial: p.partial, ...(items ? { items } : {}) }, bubbles: true, composed: true }));
  }

  /** The packs to narrow the library to (id -> label); the pack select shows only with two or more installed (#109). */
  private packList(): Map<string, string> {
    const packs = new Map<string, string>();
    for (const e of this.entries) if (e.pack && e.packLabel) packs.set(e.pack, e.packLabel);
    return packs;
  }

  /** The kits to build with (#595), at the head of "My furniture". */
  private kitRow(searching: boolean) {
    if (!this.kits?.length || !this.admin || searching) return nothing;
    return html`<div class="fp3d-lib-kits">
      <span class="fp3d-lib-hint">${this.t("lib_kits_hint")}</span>
      ${this.kits.map((k) => html`<button class="fp3d-lib-kit" @click=${() => this.openKit(k.id, null)}><span aria-hidden="true">${k.icon}</span> ${this.t("kit_new", { kit: this.t(`kit_${k.id}`) })}</button>`)}
    </div>`;
  }

  private openKit(kit: string, type: string | null): void {
    const item = type ? type.split(":").slice(2).join(":") : undefined;
    this.dispatchEvent(new CustomEvent("library-kit", { detail: { kit, ...(item ? { item } : {}) }, bubbles: true, composed: true }));
  }

  private card(c: LibraryCard) {
    const t = this.t;
    const first = c.entries[0];
    const family = c.entries.length > 1;
    const fav = this._fav.includes(first.key);
    // a family card shows the variant under the pointer (its picture once drawn, the first one meanwhile)
    const shownKey = this._shown.get(first.key);
    const shown = (shownKey && c.entries.find((e) => e.key === shownKey)) || first;
    const pic = this._thumbs.get(pictureKey(shown)) ?? this._thumbs.get(pictureKey(first));
    // ✨ an item with live parts (#466), beside its light or power sign
    const badge = `${c.entries.some((e) => e.live) ? "✨" : ""}${first.light ? "💡" : first.electric ? "⚡" : ""}`;
    const updates = updatesOnCard(c.entries.map((e) => e.type), this.updates, this.admin);
    return html`<div class="fp3d-lc ${family ? "fp3d-lc-family" : ""} ${this.armed && c.entries.some((e) => e.type === this.armed) ? "fp3d-lc-armed" : ""}" title=${shown.ikea ? `${shown.label} (IKEA ${shown.ikea})` : shown.label} @mouseleave=${() => family && this.showVariant(first.key, null, null)}>
      <button
        class="fp3d-lc-main"
        ?disabled=${!this.admin}
        @click=${() => this.pick(first)}
        @dragstart=${(e: Event) => e.preventDefault()}
        @pointerdown=${(e: PointerEvent) => this.admin && this.drag.down(e, { type: shown.type, mirror: shown.mirror, pic, row: this.layout === "row" }, () => this.used(shown))}
        @mouseenter=${(e: Event) => this.preview(first.type, e.currentTarget as HTMLElement)}
        @focus=${(e: Event) => this.preview(first.type, e.currentTarget as HTMLElement)}
        @mouseleave=${() => this.preview(null, null)}
        @blur=${() => this.preview(null, null)}
      >
        ${this.lite ? nothing : html`<span class="fp3d-lc-pic" data-key=${first.key}>${pic ? html`<img src=${pic} alt="" loading="lazy" class=${(this._thumbs.has(pictureKey(shown)) ? shown : first).mirror ? "fp3d-lc-mirrored" : ""} />` : html`<span class="fp3d-lc-wait"></span>`}</span>`}
        <span class="fp3d-lc-label">${c.label}${badge ? html` <span class="fp3d-lc-badge">${badge}</span>` : nothing}</span>
        <span class="fp3d-lc-sub">${family ? t("lib_sizes", { n: c.entries.length }) : sizeText(first.size, this.language, this.unit)}${first.packLabel ? html` · ${first.packLabel}` : nothing}</span>
      </button>
      ${family
        ? html`<div class="fp3d-lc-chips">
            ${c.entries.map(
              (e) => html`<button
                title="${e.label} · ${sizeText(e.size, this.language, this.unit)}"
                ?disabled=${!this.admin}
                class="fp3d-lc-chip ${shown.key === e.key && family && shownKey ? "on" : ""}"
                @click=${() => this.pick(e)}
                @mouseenter=${(ev: Event) => this.showVariant(first.key, e, ev.currentTarget as HTMLElement)}
                @focus=${(ev: Event) => this.showVariant(first.key, e, ev.currentTarget as HTMLElement)}
                @mouseleave=${() => this.preview(null, null)}
                @blur=${() => this.preview(null, null)}
              >${e.variant ?? e.label}</button>`,
            )}
          </div>`
        : nothing}
      ${updates.length
        ? html`<button
            class="fp3d-lc-update"
            title=${t("lib_update_title")}
            @click=${() => this.dispatchEvent(new CustomEvent("library-update", { detail: { types: updates }, bubbles: true, composed: true }))}
          >
            ⟳ ${t("upd_update")}
          </button>`
        : nothing}
      ${first.kit && this.admin
        ? html`<button class="fp3d-lc-kit" title=${t("lib_kit_edit")} aria-label="${t("lib_kit_edit")}: ${first.label}" @click=${() => this.openKit(first.kit!, first.type)}>✎</button>`
        : nothing}
      <button class="fp3d-lc-fav ${fav ? "on" : ""}" title=${fav ? t("lib_fav_remove") : t("lib_fav_add")} aria-label=${fav ? t("lib_fav_remove") : t("lib_fav_add")} @click=${() => this.toggleFav(first.key)}>${fav ? "★" : "☆"}</button>
    </div>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        display: flex;
        min-height: 0;
        min-width: 0;
      }
      .fp3d-lib-main {
        flex: 1;
        min-width: 0;
        min-height: 0;
        display: flex;
        flex-direction: column;
      }
      /* the groups at the left */
      .fp3d-lib-groups {
        flex: none;
        width: 122px;
        box-sizing: border-box;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 2px;
        padding: 12px 6px;
        border-right: 1px solid var(--fp3d-line);
        scrollbar-width: thin;
      }
      .fp3d-lib-groups button {
        flex: none;
        min-height: 36px;
        padding: 6px 10px;
        font: inherit;
        font-size: 13.5px;
        line-height: 1.2;
        text-align: left;
        color: var(--fp3d-text);
        background: none;
        border: 0;
        border-radius: 6px;
        cursor: pointer;
      }
      .fp3d-lib-groups button:hover {
        background: color-mix(in srgb, var(--fp3d-accent) 8%, transparent);
      }
      .fp3d-lib-groups button[aria-pressed="true"] {
        font-weight: 600;
        color: var(--fp3d-accent);
        background: color-mix(in srgb, var(--fp3d-accent) 14%, transparent);
      }
      .fp3d-lib-groups .fp3d-lib-none {
        color: var(--fp3d-muted);
        opacity: 0.6;
      }
      /* the search and the chips stay in view, the cards scroll under them */
      .fp3d-lib-top {
        flex: none;
        padding: 12px 12px 4px;
      }
      :host([layout="narrow"]) .fp3d-lib-top {
        padding: 10px 10px 4px;
      }
      :host([layout="row"]) .fp3d-lib-top {
        padding: 0 14px 4px;
      }
      .fp3d-lib-list {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
        padding: 6px 12px 16px;
        scrollbar-width: thin;
      }
      :host([layout="narrow"]) .fp3d-lib-list {
        padding: 6px 10px 16px;
      }
      :host([layout="row"]) .fp3d-lib-list {
        padding: 4px 14px 8px;
      }
      .fp3d-lib-bar {
        display: flex;
        gap: 6px;
        margin-bottom: 8px;
      }
      .fp3d-lib-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 6px;
      }
      :host([layout="row"]) .fp3d-lib-top > .fp3d-lib-pills {
        flex-wrap: nowrap;
        overflow-x: auto;
        margin-inline: -14px;
        padding-inline: 14px;
        scrollbar-width: none;
      }
      .fp3d-lib-pill {
        position: relative;
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        max-width: 100%;
        min-height: 34px;
        box-sizing: border-box;
        padding: 0 12px;
        font: inherit;
        font-size: 13px;
        font-weight: 500;
        color: var(--fp3d-text);
        background: none;
        border: 1px solid var(--fp3d-line);
        border-radius: 999px;
        cursor: pointer;
        white-space: nowrap;
      }
      .fp3d-lib-pill > span:first-child {
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .fp3d-lib-pill:hover {
        border-color: var(--fp3d-accent);
      }
      .fp3d-lib-pill.on {
        color: var(--fp3d-primary-text);
        background: var(--fp3d-primary);
        border-color: var(--fp3d-primary);
        font-weight: 600;
      }
      .fp3d-lib-menu {
        padding-right: 8px;
      }
      .fp3d-lib-pill .fp3d-ui-icon {
        flex: none;
        width: 15px;
        height: 15px;
      }
      .fp3d-lib-menu select {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        /* 16 px: iOS zooms the page into a smaller field */
        font-size: 16px;
        opacity: 0;
        cursor: pointer;
      }
      .fp3d-lib-menu:focus-within,
      .fp3d-lib-pill:focus-visible,
      .fp3d-lib-groups button:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 1px;
      }
      .fp3d-lib-groups button:focus-visible {
        outline-offset: -2px;
      }
      .fp3d-search {
        flex: 1;
        min-width: 0;
        min-height: 36px;
        box-sizing: border-box;
        font: inherit;
        font-size: 14px;
        color: var(--fp3d-text);
        background: var(--fp3d-panel, #0d1424);
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
        padding: 6px 10px;
      }
      .fp3d-lib-badge {
        display: inline-block;
        min-width: 16px;
        padding: 0 5px;
        font-size: 11px;
        font-weight: 700;
        line-height: 16px;
        text-align: center;
        color: var(--fp3d-primary-text);
        background: var(--fp3d-primary);
        border-radius: 999px;
      }
      .fp3d-lib-drawer {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
        margin-bottom: 6px;
      }
      .fp3d-lib-drawer[hidden] {
        display: none;
      }
      .fp3d-lib-drawer .fp3d-lib-chips {
        grid-column: 1 / -1;
        margin-bottom: 0;
      }
      .fp3d-lib-sel {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
        font-size: 11px;
        color: var(--fp3d-muted);
      }
      .fp3d-lib-sel select {
        min-height: 36px;
        min-width: 0;
        box-sizing: border-box;
        font: inherit;
        font-size: 13px;
        color: var(--fp3d-text);
        background: var(--fp3d-panel, #0d1424);
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
        padding: 0 6px;
      }
      /* one column with the filters open: they and the furniture scroll as one, the search stays (#943); fixed at the top
         they took the height of an open fold, and nothing of the list was left */
      :host([layout="narrow"]) .fp3d-lib-main:has(.fp3d-lib-drawer:not([hidden])) {
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
      }
      :host([layout="narrow"]) .fp3d-lib-main:has(.fp3d-lib-drawer:not([hidden])) > .fp3d-lib-top {
        display: contents;
      }
      :host([layout="narrow"]) .fp3d-lib-main:has(.fp3d-lib-drawer:not([hidden])) > .fp3d-lib-top > * {
        flex: none;
        margin-inline: 10px;
      }
      :host([layout="narrow"]) .fp3d-lib-main:has(.fp3d-lib-drawer:not([hidden])) > .fp3d-lib-top > .fp3d-lib-bar {
        position: sticky;
        top: 0;
        z-index: 3;
        margin: 0;
        padding: 10px 10px 8px;
        background: var(--fp3d-chrome-solid, var(--fp3d-panel, #0d1424));
      }
      :host([layout="narrow"]) .fp3d-lib-main:has(.fp3d-lib-drawer:not([hidden])) > .fp3d-lib-list {
        flex: none;
        overflow: visible;
      }
      :host([layout="row"]) .fp3d-lib-main:has(.fp3d-lib-drawer:not([hidden])) {
        overflow-y: auto;
        overscroll-behavior: contain;
      }
      :host([layout="row"]) .fp3d-lib-main:has(.fp3d-lib-drawer:not([hidden])) > .fp3d-lib-list {
        flex: none;
        overflow-y: visible;
      }
      :host([layout="narrow"]) .fp3d-lib-drawer {
        grid-template-columns: minmax(0, 1fr);
      }
      .fp3d-lib-sr {
        position: absolute;
        width: 1px;
        height: 1px;
        margin: -1px;
        padding: 0;
        overflow: hidden;
        clip: rect(0 0 0 0);
        white-space: nowrap;
        border: 0;
      }
      .fp3d-lib-empty {
        margin: 4px 0 8px;
      }
      .fp3d-lib-clear-big {
        padding: 6px 12px;
      }
      .fp3d-lib-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-bottom: 6px;
      }
      /* fingers need 40-44 px; the shared coarse rules live in the editor's styles and do not reach this shadow root */
      @media (pointer: coarse) {
        .fp3d-search,
        .fp3d-lib-pill,
        .fp3d-lib-groups button,
        .fp3d-lib-sel select,
        .fp3d-chip,
        .fp3d-lib-clear,
        .fp3d-lib-jump,
        .fp3d-lib-links a,
        .fp3d-lib-more,
        .fp3d-lib-away .fp3d-lib-away-add,
        .fp3d-lib-away .fp3d-lib-away-more {
          min-height: var(--fp3d-touch, 44px);
        }
        .fp3d-lib-pill,
        .fp3d-chip {
          min-width: 44px;
        }
      }
      .fp3d-chip {
        font: inherit;
        font-size: 12px;
        color: var(--fp3d-text);
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid var(--fp3d-line);
        border-radius: 999px;
        padding: 3px 9px;
        cursor: pointer;
        white-space: nowrap;
      }
      .fp3d-chip.on {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        border-color: var(--fp3d-accent);
        font-weight: 600;
      }
      .fp3d-chip-f {
        font-size: 11px;
      }
      .fp3d-lib-hint {
        margin: 2px 0 8px;
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .fp3d-lib-active {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 4px 8px;
        margin: 0 0 8px;
        padding: 5px 8px;
        font-size: 12px;
        color: var(--fp3d-text);
        border: 1px solid var(--fp3d-accent);
        border-radius: 8px;
        background: rgba(80, 200, 255, 0.08);
      }
      .fp3d-lib-hidden {
        color: var(--fp3d-muted);
      }
      .fp3d-lib-clear {
        margin-left: auto;
        padding: 2px 8px;
        font: inherit;
        font-size: 12px;
        font-weight: 600;
        color: var(--fp3d-accent);
        background: none;
        border: 1px solid var(--fp3d-accent);
        border-radius: 999px;
        cursor: pointer;
      }
      .fp3d-lib-own input {
        flex: none;
        width: 16px;
        height: 16px;
        margin: 0;
        accent-color: var(--fp3d-accent);
      }
      .fp3d-lib-own:focus-within {
        border-color: var(--fp3d-accent);
      }
      .fp3d-lib-jump {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        min-height: 32px;
        margin: 0 0 6px;
        padding: 0;
        font: inherit;
        font-size: 13px;
        font-weight: 600;
        text-align: left;
        color: var(--fp3d-accent);
        background: none;
        border: 0;
        cursor: pointer;
      }
      /* open, its list can be long: the line that closes it stays in sight */
      .fp3d-lib-jump[aria-expanded="true"] {
        position: sticky;
        top: 0;
        z-index: 2;
        width: 100%;
        background: var(--fp3d-chrome-solid, var(--fp3d-panel, #0d1424));
        /* the list's own edge over it, where the cards would show */
        box-shadow: 0 -8px 0 var(--fp3d-chrome-solid, var(--fp3d-panel, #0d1424));
      }
      @media (pointer: coarse) {
        .fp3d-lib-jump {
          min-height: var(--fp3d-touch, 44px);
        }
      }
      .fp3d-lib-jump[aria-expanded="true"] .fp3d-ui-icon {
        transform: rotate(180deg);
      }
      .fp3d-lib-jump .fp3d-ui-icon {
        width: 15px;
        height: 15px;
      }
      .fp3d-lib-away + .fp3d-lib-grid {
        margin-top: 12px;
      }
      .fp3d-lib-links {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 4px;
        margin: 4px 0 8px;
        font-size: 13px;
      }
      .fp3d-lib-links a {
        padding: 6px 0;
        color: var(--fp3d-accent);
      }
      a.fp3d-lib-away-add {
        display: inline-flex;
        align-items: center;
        box-sizing: border-box;
        text-decoration: none;
      }
      .fp3d-lib-head {
        display: flex;
        gap: 6px;
        margin: 14px 0 6px;
        font-size: 13px;
        font-weight: 600;
      }
      .fp3d-lib-count {
        margin-left: auto;
        font-weight: 400;
        font-size: 12px;
        color: var(--fp3d-muted);
        font-variant-numeric: tabular-nums;
      }
      .fp3d-lib-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
        gap: 8px;
        /* a finger pulls a card out sideways, up and down it scrolls */
        touch-action: pan-y;
      }
      :host([layout="narrow"]) .fp3d-lib-grid {
        grid-template-columns: repeat(auto-fill, minmax(min(118px, 50% - 4px), 1fr));
      }
      /* a phone on its side: small cards, so that more than one is in sight (#917) */
      @media (max-height: 500px) {
        :host([layout="narrow"]) :is(.fp3d-lib-top, .fp3d-lib-list) {
          padding: 6px 8px 4px;
        }
        :host([layout="narrow"]) .fp3d-lib-top > .fp3d-lib-pills {
          flex-wrap: nowrap;
          overflow-x: auto;
          scrollbar-width: none;
        }
        :host([layout="narrow"]) .fp3d-lc-pic {
          height: 52px;
        }
        :host([layout="narrow"]) .fp3d-lc-label {
          -webkit-line-clamp: 1;
        }
        :host([layout="narrow"]) .fp3d-lc-fav {
          top: 2px;
          right: 2px;
          width: 26px;
          height: 26px;
          font-size: 15px;
          line-height: 26px;
        }
      }
      /* a phone's half sheet: one row, a card is pulled up out of it */
      :host([layout="row"]) .fp3d-lib-grid {
        display: flex;
        overflow-x: auto;
        margin-inline: -14px;
        padding-inline: 14px;
        scrollbar-width: none;
        touch-action: pan-x;
      }
      :host([layout="row"]) .fp3d-lib-grid > * {
        flex: 0 0 116px;
        width: 116px;
      }
      .fp3d-lc {
        position: relative;
        display: flex;
        flex-direction: column;
        /* cards out of view are not laid out or painted: a first letter typed shows hundreds of them (#131) */
        content-visibility: auto;
        contain-intrinsic-size: auto 220px;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid var(--fp3d-line);
        border-radius: 10px;
        overflow: hidden;
      }
      .fp3d-lc:hover,
      .fp3d-lc-armed {
        border-color: var(--fp3d-accent);
      }
      .fp3d-lc-main {
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 2px;
        padding: 6px 6px 5px;
        font: inherit;
        color: var(--fp3d-text);
        background: none;
        border: 0;
        text-align: left;
        cursor: grab;
        touch-action: inherit;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
      }
      .fp3d-lc-main:disabled {
        cursor: default;
        opacity: 0.6;
      }
      .fp3d-lc-pic {
        display: block;
        height: 84px;
      }
      .fp3d-lc-pic img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
        pointer-events: none;
      }
      .fp3d-lc-pic img.fp3d-lc-mirrored {
        transform: scaleX(-1);
      }
      .fp3d-lc-wait {
        display: block;
        width: 100%;
        height: 100%;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.03);
      }
      .fp3d-lc-label {
        font-size: 12.5px;
        font-weight: 600;
        line-height: 1.25;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      :host([layout="row"]) .fp3d-lc-label {
        -webkit-line-clamp: 1;
      }
      .fp3d-lc-badge {
        font-size: 10px;
      }
      .fp3d-lc-sub {
        font-size: 11.5px;
        color: var(--fp3d-muted);
        line-height: 1.3;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .fp3d-lc-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 3px;
        padding: 0 6px 6px;
      }
      .fp3d-lc-chip {
        font: inherit;
        font-size: 11px;
        color: var(--fp3d-text);
        background: rgba(255, 255, 255, 0.07);
        border: 1px solid var(--fp3d-line);
        border-radius: 6px;
        padding: 2px 6px;
        cursor: pointer;
        white-space: nowrap;
      }
      .fp3d-lc-chip:hover,
      .fp3d-lc-chip.on {
        border-color: var(--fp3d-accent);
        color: var(--fp3d-accent);
      }
      .fp3d-lc-fav {
        position: absolute;
        top: 4px;
        right: 4px;
        width: 22px;
        height: 22px;
        padding: 0;
        font-size: 14px;
        line-height: 22px;
        color: #e6eef6;
        background: rgba(4, 16, 24, 0.62);
        border: 0;
        border-radius: 50%;
        cursor: pointer;
      }
      .fp3d-lc-fav.on,
      .fp3d-lc-fav:hover {
        color: #ffd166;
      }
      @media (pointer: coarse) {
        .fp3d-lc-fav {
          width: 40px;
          height: 40px;
          font-size: 19px;
          line-height: 40px;
        }
        .fp3d-lc-fav::after {
          content: "";
          position: absolute;
          inset: -4px -4px -8px -8px;
        }
      }
      /* two small cards beside each other (#944): the star keeps to its corner, the middle of the picture picks the thing */
      @media (pointer: coarse) {
        :host([layout="narrow"]) .fp3d-lc-fav {
          top: 0;
          right: 0;
          width: 28px;
          height: 28px;
          font-size: 15px;
          line-height: 28px;
        }
        :host([layout="narrow"]) .fp3d-lc-fav::after {
          inset: 0;
        }
      }
      .fp3d-lc-update {
        position: absolute;
        top: 4px;
        left: 4px;
        padding: 2px 7px;
        font: inherit;
        font-size: 10.5px;
        font-weight: 600;
        color: #04101a;
        background: #ffd166;
        border: 0;
        border-radius: 999px;
        cursor: pointer;
      }
      .fp3d-lc-kit {
        position: absolute;
        top: 4px;
        left: 4px;
        width: 24px;
        height: 24px;
        padding: 0;
        font: inherit;
        font-size: 13px;
        color: #e6eef6;
        background: rgba(4, 16, 24, 0.62);
        border: 0;
        border-radius: 50%;
        cursor: pointer;
      }
      .fp3d-lc-kit:hover,
      .fp3d-lc-kit:focus-visible {
        color: var(--fp3d-accent);
      }
      .fp3d-lib-away {
        display: grid;
        gap: 6px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .fp3d-lib-away ul {
        margin: 2px 0 0;
        padding: 0;
        list-style: none;
      }
      .fp3d-lib-away ul li {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 3px 0;
      }
      .fp3d-lib-away ul span {
        flex: 1;
        min-width: 0;
      }
      .fp3d-lib-away > li {
        padding: 8px 8px 8px 10px;
        font-size: 13px;
        line-height: 1.35;
        overflow-wrap: anywhere;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid var(--fp3d-line);
        border-radius: 10px;
      }
      .fp3d-lib-away b {
        font-weight: 600;
      }
      .fp3d-lib-away-count {
        white-space: nowrap;
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .fp3d-lib-away-more {
        min-height: 32px;
        margin-inline-end: 14px;
        padding: 0;
        font: inherit;
        font-size: 12px;
        color: var(--fp3d-accent);
        background: none;
        border: 0;
        cursor: pointer;
      }
      .fp3d-lib-away-add {
        flex: none;
        min-height: 34px;
        padding: 0 12px;
        font: inherit;
        font-size: 13px;
        color: var(--fp3d-text);
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
        cursor: pointer;
      }
      .fp3d-lib-away-add:hover,
      .fp3d-lib-away-add:focus-visible {
        border-color: var(--fp3d-accent);
      }
      .fp3d-lib-kits {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        margin: 4px 0 8px;
      }
      .fp3d-lib-kits .fp3d-lib-hint {
        flex-basis: 100%;
        margin: 0;
      }
      .fp3d-lib-kit {
        font: inherit;
        font-size: 13px;
        color: var(--fp3d-text);
        background: none;
        border: 1px dashed var(--fp3d-accent);
        border-radius: 10px;
        padding: 6px 10px;
        cursor: pointer;
      }
      .fp3d-lib-kit:hover,
      .fp3d-lib-kit:focus-visible {
        background: color-mix(in srgb, var(--fp3d-accent) 14%, transparent);
      }
      .fp3d-lib-more {
        display: block;
        width: 100%;
        grid-column: 1 / -1;
        margin: 6px 0 2px;
        padding: 6px;
        font: inherit;
        font-size: 12px;
        color: var(--fp3d-accent);
        background: none;
        border: 1px dashed var(--fp3d-line);
        border-radius: 8px;
        cursor: pointer;
      }
    `,
  ];
}

defineElement("h3d-library", FurnitureLibrary);
