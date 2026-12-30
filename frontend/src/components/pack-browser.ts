// The packs that can be added (#336, #818): the pack list (pack-index.ts) with a search and the three kinds, one row for
// each pack with a picture, its name, what it holds and "Add"; a tap opens the pack's own page. It stands on "More packs"
// (packs-page.ts, `paged`), a page over whatever was open, and on the Browse tab of the editor's library on a PC.
// "Add" adds a pack of ours at once, at the commit the pack list names (as "Add these 4" does, #814); a pack of somebody
// else, a choice of items, an update and every question go through the preview of what changes first (#189, insisting on the
// previewed commit). Home Assistant fetches the list and every pack; without internet it says so quietly and the installed
// packs are untouched. A chunk of its own (editor/lazy.ts). Fires "packs-changed" after an install or a removal,
// "view-change" when this screen takes a new style or language, "browse-inside" (whether a pack or a preview is open) and
// "browse-done" when the preview somebody was sent to is closed.

import { backPane } from "../back-pane.ts";
import { defineElement } from "../define.ts";
import { css, html, LitElement, nothing, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { addPacks, fetchPackUpdates, installPackFromUrl, previewPackFromUrl, removePack, setPackUpdateSettings } from "../api.ts";
import { askConfirm } from "../ask.ts";
import { listedHas } from "../ext-rows.ts";
import { errorText } from "../failure.ts";
import { packErrorText } from "../pack-error.ts";
import { languageCode, loadLanguage, translate, uiLanguage, type I18nKey } from "../i18n.ts";
import { allCategories, allPublishers, browsePacks, loadPackIndex, packStatus, type IndexPack, type PackIndex } from "../pack-index.ts";
import { firstPicks, itemChoices, pickedItems } from "../pack-items.ts";
import { askingFirst, confirmText, packMeta, previewName, removeText, shortCommit, textsLines, warningVars, type ConfirmCode, type PackPreview } from "../pack-updates.ts";
import { setName, setsToAdd, type WantedPack } from "../pack-add.ts";
import { isUsed, renderUse, type Used } from "../pack-use.ts";
import { PACK_KINDS, type PackKind, PACKS_SITE, packsSite } from "../pack-kinds.ts";
import { packSwatch, styleSwatch, swatchCss } from "../style-swatch.ts";
import { packStyle, STYLES, type PackStyle } from "../looks.ts";
import { styleName } from "../style-names.ts";
import { need } from "../lazy-part.ts";
import { loadItemTicks, loadPackAdder, loadPackChoice } from "./editor/lazy.ts";
import { extCss } from "./ext-css.ts";
import { extIcon } from "./ext-icons.ts";
import type { FurniturePack, PackItem } from "../packs.ts";
import { controls, tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { formatDateTime, timeStyleOf } from "../time-text.ts";

const THUMB_PX = 96;
/** The backend's questions and doubts (pack_updates.py): the preview shows them, nothing is answered for the editor. */
const ASKS = ["older_release", "same_release", "pinned", "replaces_bundled", "replaces_official", "other_author", "foreign_commit", "looks_like_ours"];
const KIND_TEXTS: Record<PackKind, I18nKey> = { furniture: "furniture", style: "styles_title", language: "languages" };
/** Pictures drawn so far, by pack, release and item: kept for the page. */
const pictures = new Map<string, string>();

export class PackBrowser extends LitElement {
  static properties = {
    hass: { attribute: false },
    packs: { attribute: false },
    picture: { attribute: false },
    want: { attribute: false },
    wantItems: { attribute: false },
    wantPacks: { attribute: false },
    wantKind: { attribute: false },
    paged: { type: Boolean, reflect: true },
    _index: { state: true },
    _failed: { state: true },
    _loading: { state: true },
    _query: { state: true },
    _kind: { state: true },
    _category: { state: true },
    _publisher: { state: true },
    _open: { state: true },
    _preview: { state: true },
    _picks: { state: true },
    _busy: { state: true },
    _msg: { state: true },
    _drawn: { state: true },
    _source: { state: true },
    _set: { state: true },
    _adding: { state: true },
    _faults: { state: true },
    _used: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  /** The packs installed now (bundled and imported). */
  declare packs: FurniturePack[] | undefined;
  /** Draws a whole item (not installed) as a picture; null: no pictures. */
  declare picture: ((item: PackItem, size: number) => Promise<string | null>) | null;
  /** The pack to open with its preview: the one "Add pack" named in the library's search (#726). */
  declare want: string | null;
  /** Only these items of it: "Add this item" (#777). */
  declare wantItems: string[] | null;
  /** Several packs to show in one preview: those that no longer come with Home 3D (#729). */
  declare wantPacks: string[] | null;
  /** The list starts with the packs of this kind: "More styles …" (#791). */
  declare wantKind: PackKind | null;
  /** It stands on a page of its own, whose header has the way back. */
  declare paged: boolean;
  private declare _index: PackIndex | null;
  /** Why the index could not be loaded, while none is kept. */
  private declare _failed: { code?: string; message?: string } | null;
  private declare _loading: boolean;
  private declare _query: string;
  private declare _kind: PackKind | null;
  private declare _category: string | null;
  private declare _publisher: string | null;
  /** The pack whose page is open (its id). */
  private declare _open: string | null;
  /** What installing or updating the open pack would change, while the editor decides. */
  private declare _preview: PackPreview | null;
  /** The items ticked in the preview (#777). */
  private declare _picks: ReadonlySet<string>;
  private declare _busy: boolean;
  private declare _msg: { ok: boolean; text: string } | null;
  /** Bumped when a picture arrives. */
  private declare _drawn: number;
  /** The index URL setting being edited (null: the field is not open). */
  private declare _source: string | null;
  /** The set whose packs are being added (#724), and what the preview asks for (one array while it is open). */
  private declare _set: { name: string; wanted: WantedPack[] } | null;
  /** The packs "Add" is adding now. */
  private declare _adding: ReadonlySet<string>;
  /** Why "Add" did not add a pack, by its id. */
  private declare _faults: ReadonlyMap<string, string>;
  /** What "Use it" changed here last: "Undo" goes back. */
  declare _used: Used | null;
  private drawing = new Set<string>();
  /** Added here a moment ago: the library may still be on its way. */
  private added = new Set<string>();
  /** The packs that were here when the list was drawn: its order stays while somebody adds one after the other. */
  private shownFrom: FurniturePack[] | null = null;

  constructor() {
    super();
    this.packs = [];
    this.picture = null;
    this.want = null;
    this.wantItems = null;
    this.wantPacks = null;
    this.wantKind = null;
    this._kind = null;
    this._picks = new Set();
    this._index = null;
    this._failed = null;
    this._loading = false;
    this._query = "";
    this._category = null;
    this._publisher = null;
    this._open = null;
    this._preview = null;
    this._busy = false;
    this._msg = null;
    this._drawn = 0;
    this._source = null;
    this._set = null;
    this.paged = false;
    this._adding = new Set();
    this._faults = new Map();
    this._used = null;
  }

  /** The packs of `wantPacks` that were shown: the property stays as it was given. The editor writes it at every update
   * (Lit always does for a list), so a list put back to null here came again and started the preview anew (#814). */
  private shownPacks: string[] | null = null;

  /** The first time there is a hass (a lazy element gets its properties on its first update, not when connected). */
  private asked = false;

  protected willUpdate(changed?: PropertyValues): void {
    if (changed?.has("wantKind") && this.wantKind) {
      this._kind = this.wantKind;
      this._category = null;
      this._open = null;
    }
    if (!this.added.size && this.packs) this.shownFrom = this.packs;
    if (this.hass && (!this.asked || (changed?.has("wantPacks") && this.wantPacks && this.wantPacks !== this.shownPacks))) {
      this.asked = true;
      void this.load(false);
    }
  }

  /** Whether a pack or a preview is open in place of the list, as the page around it was told last. */
  private inside = false;

  protected updated(): void {
    const inside = !!this._index && !!(this._set || this._open);
    if (inside === this.inside) return;
    this.inside = inside;
    this.dispatchEvent(new CustomEvent("browse-inside", { detail: inside }));
  }

  /** One step back: out of a preview or a pack to the list. False on the list: the page goes. */
  goBack(): boolean {
    if (this._set) this.closeSet();
    else if (this._open) this.leavePack();
    else return false;
    return true;
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  /** The index from Home Assistant; a failure leaves the copy shown (or the quiet offline note). */
  async load(refresh: boolean): Promise<void> {
    if (!this.hass) return;
    this._loading = true;
    try {
      this._index = await loadPackIndex(this.hass, refresh);
      this._failed = null;
    } catch (err) {
      this._failed = this._index ? null : ((err ?? {}) as { code?: string });
    } finally {
      this._loading = false;
    }
    await this.openWanted();
  }

  /** Opens the preview of the pack asked for, once the list is there (offline: after "Try again"). */
  private async openWanted(): Promise<void> {
    const ids = this.wantPacks;
    if (ids && ids !== this.shownPacks && this._index) {
      this.shownPacks = ids;
      const packs = ids.flatMap((id) => this._index!.packs.filter((p) => p.id === id));
      if (packs.length) this._set = { name: this.t("add_title"), wanted: packs.map((p) => ({ url: p.url, id: p.id, name: p.name })) };
      else this._msg = { ok: false, text: this.t("lib_away_gone") };
      return;
    }
    const id = this.want;
    if (!id) return;
    if (!this._index) {
      await this.updateComplete;
      return this.renderRoot.querySelector<HTMLElement>("button")?.focus();
    }
    this.want = null;
    const entry = this._index.packs.find((p) => p.id === id);
    this.openPack(entry ? id : null);
    const available = entry && packStatus(entry, this.installed()).state === "available";
    if (!entry) this._msg = { ok: false, text: this.t("lib_away_gone") };
    else if (available && this.wantItems) return void (this._set = { name: entry.name, wanted: [{ url: entry.url, id, name: entry.name, only: this.wantItems }] });
    else if (available) await this.previewInstall(entry);
    await this.updateComplete;
    // the button that was pressed is gone: a keyboard goes on at the preview, and a touch screen shows its Install button
    this.renderRoot.querySelector<HTMLElement>(this._preview ? ".pb-preview" : this._msg ? ".pb-msg" : "h3")?.focus();
  }

  private label = (category: string): string => {
    if ((PACK_KINDS as readonly string[]).includes(category)) return this.t(KIND_TEXTS[category as PackKind]);
    const key = `lib_kind_${category}` as I18nKey;
    const text = this.t(key);
    return text === key ? category.replace(/[_-]+/g, " ").replace(/^./, (c) => c.toUpperCase()) : text;
  };

  private installed(): FurniturePack[] {
    return this.packs ?? [];
  }

  /** A picture of an item of a listed pack, drawn once and kept. */
  private pictureOf(entry: IndexPack, item: PackItem | undefined): string | null {
    if (!item || !this.picture) return null;
    const key = `${entry.id}|${entry.release}|${item.id}`;
    const url = pictures.get(key);
    if (url) return url;
    if (!this.drawing.has(key)) {
      this.drawing.add(key);
      const draw = this.picture;
      void Promise.resolve()
        .then(() => draw(item, THUMB_PX))
        .then((drawn) => {
          if (drawn) pictures.set(key, drawn);
          this._drawn++;
        })
        .catch(() => undefined);
    }
    return null;
  }

  private thumbOf(entry: IndexPack): PackItem | PackStyle | undefined {
    return entry.previews.find((p) => p.id === entry.thumbnail) ?? entry.previews[0];
  }

  /** The small picture of a listed pack: one of its items or styles, or the code of its language. */
  private renderThumb(entry: IndexPack) {
    const shown = this.thumbOf(entry);
    if (entry.kind === "language") return html`<span class="pic code" aria-hidden="true">${entry.language}</span>`;
    if (entry.kind === "style") return html`<span class="pic" aria-hidden="true">${shown ? packSwatch(entry, shown as PackStyle) : nothing}</span>`;
    const pic = this.pictureOf(entry, shown as PackItem | undefined);
    return html`<span class="pic" aria-hidden="true">${pic ? html`<img src=${pic} alt="" />` : extIcon("sofa")}</span>`;
  }

  protected render() {
    const index = this._index;
    if (!index) {
      if (this._failed) return this.renderOffline();
      return html`<p class="pb-note" role="status">${this.t("loading")}</p>`;
    }
    if (this._set) {
      need(loadPackAdder);
      return html`<div ${backPane("packs-set", () => this.closeSet())}><h3d-pack-adder .hass=${this.hass} .wanted=${this._set.wanted} .heading=${this._set.name} @adder-close=${() => this.closeSet()}></h3d-pack-adder></div>`;
    }
    const open = this._open ? index.packs.find((p) => p.id === this._open) : undefined;
    return html`${index.stale ? html`<p class="pb-note">${this.t("pb_stale", { time: formatDateTime(index.fetched_at * 1000, timeStyleOf(this.hass)) })}</p>` : nothing}
      ${this._msg ? html`<p class="pb-msg ${this._msg.ok ? "" : "error"}" role="status" tabindex="-1">${this._msg.text}</p>` : nothing} ${open ? this.renderPack(open) : this.renderList(index)}`;
  }

  /** Why there is no list, and what helps (#837): GitHub's waiting time, a list that this version cannot read, or no connection. */
  private noList(): string {
    const { code, message = "" } = this._failed ?? {};
    if (code === "rate_limited") return this.packError(this._failed);
    if (/^(invalid_index|too_large)\b/.test(message)) return this.t("pb_unreadable");
    if (/^not_found\b/.test(message)) return this.t("pb_not_found");
    if (code !== "offline") return this.t("pb_failed");
    return this.t(this.wantPacks ? "left_offline" : "pb_offline");
  }

  private renderOffline() {
    return html`<div class="pb-offline" role="status">
      <p class="pb-note">${this.noList()}</p>
      <div class="acts"><button class="fp3d-btn" ?disabled=${this._loading} @click=${() => void this.load(true)}>${this.t("pb_retry")}</button></div>
      ${this.renderSource()}
    </div>`;
  }

  private renderList(index: PackIndex) {
    const filter = { query: this._query, kind: this._kind, category: this._category, publisher: this._publisher };
    const shown = browsePacks(index.packs, filter, this.shownFrom ?? this.installed(), this.label);
    return html`<div class="pb-top">
        <input class="pb-search" type="search" .value=${this._query} placeholder=${this.t("pb_search")} aria-label=${this.t("pb_search")} @input=${(e: Event) => (this._query = (e.target as HTMLInputElement).value)} />
        <div class="pb-kinds" role="group" aria-label=${this.t("pb_kind")}>
          ${[null, ...PACK_KINDS].map((k) => html`<button aria-pressed=${this._kind === k} @click=${() => this.showKind(k)}>${this.t(k ? KIND_TEXTS[k] : "pb_kind_all")}</button>`)}
        </div>
        ${this._category || this._publisher
          ? html`<div class="acts">
              ${this._category ? html`<button class="fp3d-btn" @click=${() => (this._category = null)}>${this.label(this._category)} ${extIcon("x", 18)}</button>` : nothing}
              ${this._publisher ? html`<button class="fp3d-btn" @click=${() => (this._publisher = null)}>${this._publisher} ${extIcon("x", 18)}</button>` : nothing}
            </div>`
          : nothing}
      </div>
      ${this._query || this._kind || this._category || this._publisher ? nothing : this.renderSets(index)}
      ${shown.length
        ? html`<ul class="list">
            ${repeat(
              shown,
              (entry) => entry.id,
              (entry) => this.renderEntry(entry),
            )}
          </ul>`
        : this.renderNone(index)}
      <p class="pb-foot"><a href=${packsSite(this._kind)} target="_blank" rel="noopener noreferrer">${this.t("pb_site", { site: PACKS_SITE })}</a></p>
      ${this.renderMore(index)}`;
  }

  /** Nothing to show. A list without this kind (an older one, #832) says so, and what comes with Home 3D stands there instead. */
  private renderNone(index: PackIndex) {
    const kind = this._kind;
    if (index.packs.some((p) => !kind || p.kind === kind)) return html`<p class="pb-note" role="status">${this.t("pb_none")}</p>`;
    const again = html`<div class="acts"><button class="fp3d-btn" ?disabled=${this._loading} @click=${() => void this.load(true)}>${this.t("pb_refresh")}</button></div>`;
    if (!kind || kind === "furniture") return html`<p class="pb-note" role="status">${this.t("pb_none_listed")}</p>${again}`;
    const shipped =
      kind === "style"
        ? STYLES.map((s) => ({ name: styleName(this.hass, s), pic: styleSwatch(s), end: renderUse(this, { kind: "style", id: s.id }, styleName(this.hass, s)) }))
        : [{ name: "English", language: "en" }, ...this.installed().filter((p) => p.bundled && p.kind === "language")].map((p) => ({ name: p.name, pic: html`${p.language}`, end: renderUse(this, { kind: "language", id: p.language! }, p.name) }));
    return html`<p class="pb-note" role="status">${this.t(kind === "style" ? "pb_none_style" : "pb_none_language")}</p>
      ${again}
      <h3>${this.t("pb_bundled")}</h3>
      <ul class="list">
        ${shipped.map(({ name, pic, end }) => html`<li><div class="split"><span class="row"><span class="pic ${kind === "language" ? "code" : ""}" aria-hidden="true">${pic}</span><span class="name">${name}</span></span>${end}</div></li>`)}
      </ul>`;
  }

  /** The packs of another kind; what is here by now goes to the end. */
  private showKind(kind: PackKind | null): void {
    this._kind = kind;
    this._category = null;
    this.shownFrom = this.installed();
  }

  /** One pack: a tap opens its page, the button at the end adds it. */
  private renderEntry(entry: IndexPack) {
    const here = this.installed().find((p) => p.id === entry.id);
    const fault = this._faults.get(entry.id);
    const has = listedHas(entry, here, this.t.bind(this), uiLanguage(this.hass));
    const about = [has, entry.source === "community" ? this.t("pb_community") : ""].filter(Boolean).join(" · ");
    return html`<li data-pack=${entry.id}>
      <div class="split">
        <button class="row" @click=${() => this.openPack(entry.id)}>${this.renderThumb(entry)}<span class="name">${entry.name}${about ? html`<small>${about}</small>` : nothing}</span></button>
        ${this.renderEnd(entry)}
      </div>
      ${fault ? html`<p class="error" role="alert">${fault}</p>` : nothing}
    </li>`;
  }

  /** The end of a pack's row: what can be done with it, or that it is here. */
  private renderEnd(entry: IndexPack) {
    const status = packStatus(entry, this.installed());
    const button = (key: I18nKey, go: () => void) => html`<button class="fp3d-btn go" aria-label=${`${this.t(key)}: ${entry.name}`} @click=${go}>${this.t(key)}</button>`;
    if (this._adding.has(entry.id)) return html`<span class="state" role="status">${this.t("add_adding")}</span>`;
    if (status.state === "update") return button("pp_do_update", () => void this.lookAt(entry));
    if (status.state === "available" && !this.added.has(entry.id)) return button("lang_offer_add", () => void this.add(entry));
    const styles = this.stylesHere(entry);
    const used = styles.find(({ id }) => isUsed({ kind: "style", id }, this.hass));
    if (used) return renderUse(this, { kind: "style", id: used.id }, entry.name);
    // one style is taken at once, of several one is chosen on the pack's page
    if (styles.length > 1) return button("pb_use", () => this.openPack(entry.id));
    if (styles.length) return renderUse(this, { kind: "style", id: styles[0]!.id }, entry.name);
    if (entry.language) return renderUse(this, { kind: "language", id: entry.language }, entry.name);
    if (status.installed !== null && !status.removable) return html`<span class="state">✓ ${this.t("pb_bundled")}</span>`;
    return html`<span class="state" role="status">✓ ${this.t("add_added")}</span>`;
  }

  /** The styles of a listed style pack that is here: their stored ids, with the style as the pack has it. */
  private stylesHere(entry: IndexPack): { id: string; style: PackStyle }[] {
    if (entry.kind !== "style") return [];
    const pack = this.installed().find((p) => p.id === entry.id);
    return (pack?.styles ?? []).map((style) => ({ id: packStyle(pack!, style).id, style }));
  }

  private fault(id: string, text: string | null): void {
    const next = new Map(this._faults);
    if (text) next.set(id, text);
    else next.delete(id);
    this._faults = next;
  }

  /**
   * "Add": a pack of ours comes at once, at the commit the pack list names. One of somebody else, or from a list that
   * names no commit, shows what it is and where it comes from first; so does every question of the backend.
   */
  private async add(entry: IndexPack): Promise<void> {
    if (!this.hass || this._adding.has(entry.id)) return;
    if (entry.source !== "official" || !entry.commit) return this.lookAt(entry);
    const hass = this.hass;
    this._adding = new Set([...this._adding, entry.id]);
    this.fault(entry.id, null);
    let failed: { code?: string } | null = null;
    try {
      const [result] = await addPacks(hass, [{ url: entry.url, commit: entry.commit, pack_id: entry.id, confirmed: [] }]);
      if (result?.ok) await this.came(entry, result.pack?.language);
      else failed = result?.error ?? {};
    } catch (err) {
      failed = (err ?? {}) as { code?: string };
    }
    this._adding = new Set([...this._adding].filter((id) => id !== entry.id));
    if (failed && ASKS.includes(failed.code ?? "")) return this.lookAt(entry);
    if (failed) this.fault(entry.id, this.packError(failed));
    // the pressed button is gone: a keyboard goes on at the same pack
    await this.updateComplete;
    const row = this.renderRoot?.querySelector?.<HTMLElement>(this._open === entry.id ? ".pb-page" : `[data-pack="${entry.id}"]`);
    if (row && !(this.renderRoot as ShadowRoot).activeElement) (row.querySelector<HTMLElement>(".go") ?? row.querySelector<HTMLElement>("button, h3"))?.focus({ preventScroll: true });
  }

  /** A pack is here: its language is read anew, and everybody hears that the library changed. */
  private async came(entry: IndexPack, language: string | undefined): Promise<void> {
    this.added.add(entry.id);
    if (language && language === languageCode(this.hass?.language)) await loadLanguage(this.hass!.language, this.hass, true);
    this.dispatchEvent(new CustomEvent("packs-changed", { bubbles: true, composed: true }));
  }

  /** A pack's page with the preview of what comes. */
  private async lookAt(entry: IndexPack): Promise<void> {
    this.openPack(entry.id);
    await this.previewInstall(entry);
    await this.updateComplete;
    this.renderRoot?.querySelector?.<HTMLElement>(this._preview ? ".pb-preview" : ".pb-msg")?.focus();
  }

  /** What few people need, folded at the end: the filters, a new look at the list, and where it comes from. */
  private renderMore(index: PackIndex) {
    const publishers = allPublishers(index.packs);
    return html`<details class="pb-more">
      <summary>${this.t("fold_more")}</summary>
      <div class="in">
        <p class="sub">${this.t("pb_nine")}</p>
        ${this._kind && this._kind !== "furniture" ? nothing : html`<select aria-label=${this.t("pb_all_categories")} @change=${(e: Event) => (this._category = (e.target as HTMLSelectElement).value || null)}>
          <option value="" ?selected=${!this._category}>${this.t("pb_all_categories")}</option>
          ${allCategories(index.packs).map((c) => html`<option value=${c} ?selected=${this._category === c}>${this.label(c)}</option>`)}
        </select>`}
        ${publishers.length > 1
          ? html`<select aria-label=${this.t("pb_all_publishers")} @change=${(e: Event) => (this._publisher = (e.target as HTMLSelectElement).value || null)}>
              <option value="" ?selected=${!this._publisher}>${this.t("pb_all_publishers")}</option>
              ${publishers.map((p) => html`<option value=${p} ?selected=${this._publisher === p}>${p}</option>`)}
            </select>`
          : nothing}
        <div class="acts"><button class="fp3d-btn" ?disabled=${this._loading} @click=${() => void this.load(true)}>${this.t("pb_refresh")}</button></div>
        ${this.renderSource()}
      </div>
    </details>`;
  }

  /** The sets of the list (#724): several packs with one preview, while one of them has something to add here. */
  private renderSets(index: PackIndex) {
    const sets = setsToAdd(index, this.installed());
    if (!sets.length) return nothing;
    return html`<h3>${this.t("pb_sets")}</h3>
      <ul class="list pb-sets">
        ${sets.map(({ set, packs }) => {
          const name = setName(set, this.hass?.language ?? "en");
          return html`<li>
            <button class="row" data-set=${set.id} @click=${() => (this._set = { name, wanted: packs.map((p) => ({ url: p.url, id: p.id, name: p.name })) })}>
              ${this.renderThumb(packs[0]!)}<span class="name"><b>${name}</b><small>${packs.map((p) => p.name).join(" · ")}</small></span>${extIcon("right", 22, "end")}
            </button>
          </li>`;
        })}
      </ul>
      <h3>${this.t("pb_all_packs")}</h3>`;
  }

  private closeSet(): void {
    const name = this._set?.name;
    this._set = null;
    // somebody was sent here for this preview alone (a message, a missing item): closed, it leads back to where they were
    if (this.paged && (this.wantPacks || this.wantItems)) return void this.dispatchEvent(new CustomEvent("browse-done"));
    // back on the set's card, or on the search when it has nothing left to add
    void this.updateComplete?.then(() => {
      const cards = [...(this.renderRoot?.querySelectorAll?.<HTMLElement>("[data-set]") ?? [])];
      (cards.find((c) => c.querySelector("b")?.textContent === name) ?? this.renderRoot?.querySelector?.<HTMLElement>(".pb-search"))?.focus();
    });
  }

  /** Where the list comes from (#336): Home 3D's index, or another one on GitHub (a fork); kept by Home Assistant. */
  private renderSource() {
    return html`<details class="pb-source" @toggle=${(e: Event) => void this.openSource((e.target as HTMLDetailsElement).open)}>
      <summary>${this.t("pb_index_url")}</summary>
      ${this._source === null
        ? nothing
        : html`<p class="sub">${this.t("pb_index_url_hint")}</p>
            <div class="pb-bar">
              <input type="url" maxlength="500" .value=${this._source} aria-label=${this.t("pb_index_url")} @input=${(e: Event) => (this._source = (e.target as HTMLInputElement).value)} />
              <button class="fp3d-btn" ?disabled=${this._busy} @click=${() => void this.saveSource()}>${this.t("ask_ok")}</button>
            </div>`}
    </details>`;
  }

  private async openSource(open: boolean): Promise<void> {
    if (!open || !this.hass) return;
    try {
      this._source = (await fetchPackUpdates(this.hass)).settings.index_url ?? "";
    } catch {
      this._source = "";
    }
  }

  private async saveSource(): Promise<void> {
    if (!this.hass || this._source === null) return;
    this._busy = true;
    try {
      await setPackUpdateSettings(this.hass, { index_url: this._source.trim() });
      this._msg = null;
      this._open = null;
      await this.load(true);
    } catch (err) {
      this._msg = { ok: false, text: errorText(err) };
    } finally {
      this._busy = false;
    }
  }

  private meta(entry: IndexPack): string {
    const [key, n] = packMeta(entry);
    return this.t(key, { n, release: entry.release, licence: entry.licence });
  }

  private openPack(id: string | null): void {
    this._open = id;
    this._preview = null;
    this._msg = null;
  }

  /** Back from a pack to the list, on its row. */
  private leavePack(): void {
    const id = this._open;
    this.openPack(null);
    void this.updateComplete?.then(() => this.renderRoot?.querySelector?.<HTMLElement>(`[data-pack="${id}"] button`)?.focus());
  }

  private renderPack(entry: IndexPack) {
    const lang = this.hass?.language ?? "en";
    const status = packStatus(entry, this.installed());
    const more = entry.kind === "furniture" ? entry.items - entry.previews.length : 0;
    const styles = this.stylesHere(entry);
    return html`<div class="pb-page" ${backPane("pack", () => this.leavePack())}>
      ${this.paged ? nothing : html`<button class="fp3d-btn pb-back" @click=${() => this.leavePack()}>← ${this.t("back")}</button>`}
      <h3 tabindex="-1">${entry.name}</h3>
      <p class="sub">${this.meta(entry)}</p>
      ${entry.description ? html`<p>${entry.description}</p>` : nothing}
      ${this._faults.has(entry.id) ? html`<p class="error" role="alert">${this._faults.get(entry.id)}</p>` : nothing}
      ${this._preview ? this.renderPreview(entry, this._preview) : this.renderActions(entry, status)}
      ${styles.length || entry.previews.length
        ? html`<ul class="pb-previews ${entry.kind}">
              ${styles.length
                ? styles.map(({ id, style }) => html`<li>${packSwatch(entry, style)}<span>${previewName(style, lang)}</span>${renderUse(this, { kind: "style", id }, previewName(style, lang))}</li>`)
                : entry.previews.map((item) => {
                    const name = previewName(item, lang);
                    if (entry.kind === "style") return html`<li>${packSwatch(entry, item as PackStyle)}<span>${name}</span></li>`;
                    const pic = this.pictureOf(entry, item as PackItem);
                    return html`<li><span class="pb-pic">${pic ? html`<img src=${pic} alt="" width=${THUMB_PX} height=${THUMB_PX} />` : nothing}</span><span>${name}</span></li>`;
                  })}
            </ul>
            ${more > 0 ? html`<p class="sub">${this.t("pb_more", { n: more })}</p>` : nothing}`
        : nothing}
      <div class="facts sub">
        <span>${this.t("pack_from")} ${entry.publisher}${entry.source === "community" ? ` · ${this.t("pb_community")}` : ""} · <a href=${entry.url} target="_blank" rel="noreferrer noopener">${this.t("pb_on_github")}</a></span>
        ${entry.release_note ? html`<span>v${entry.release}: ${entry.release_note}</span>` : nothing}
      </div>
    </div>`;
  }

  private renderActions(entry: IndexPack, status: ReturnType<typeof packStatus>) {
    // what is here of it can change without GitHub (#777)
    const here = status.removable && entry.kind === "furniture" ? this.installed().find((p) => p.id === entry.id) : undefined;
    if (here) need(loadPackChoice);
    const adding = this._adding.has(entry.id);
    const busy = this._busy || adding;
    const free = status.state === "available" && !this.added.has(entry.id);
    return html`<div class="acts">
      ${free ? html`<button class="fp3d-btn fp3d-primary go" ?disabled=${busy} @click=${() => void this.add(entry)}>${this.t(adding ? "add_adding" : "lang_offer_add")}</button>` : nothing}
      ${free && entry.kind === "furniture" && entry.source === "official" ? html`<button class="fp3d-btn" ?disabled=${busy} @click=${() => void this.previewInstall(entry)}>${this.t("pi_choose")}</button>` : nothing}
      ${status.state === "update" ? html`<button class="fp3d-btn fp3d-primary" ?disabled=${busy} @click=${() => void this.previewInstall(entry)}>${this.t("pb_update", { release: entry.release })}</button>` : nothing}
      ${entry.language && !free ? renderUse(this, { kind: "language", id: entry.language }, entry.name) : nothing}
      ${status.state !== "available" && !status.removable ? html`<span class="state">✓ ${this.t("pb_bundled")}</span>` : nothing}
      ${!free && (status.state === "available" || (status.state === "installed" && status.removable)) ? html`<span class="state" role="status">✓ ${this.here(entry) ?? this.t("add_added")}</span>` : nothing}
      ${status.removable ? html`<button class="fp3d-btn fp3d-danger" ?disabled=${busy} @click=${() => void this.removeEntry(entry)}>${this.t("pack_remove")}</button>` : nothing}
      ${here ? html`<h3d-pack-choice roomy .hass=${this.hass} .pack=${here} @pack-remove=${() => void this.removeEntry(entry)}></h3d-pack-choice>` : nothing}
    </div>`;
  }

  /** "3 of 261 items" of a pack that is here in part (#777). */
  private here(entry: IndexPack): string | undefined {
    const pack = this.installed().find((p) => p.id === entry.id);
    return pack?.total ? this.t("pi_some", { n: pack.items.length, total: pack.total }) : undefined;
  }

  /** What an install or update changes, from GitHub (the commit shown is the one installed). */
  private renderPreview(entry: IndexPack, p: PackPreview) {
    const c = p.changes;
    const update = p.installed !== null;
    const choices = itemChoices(p);
    if (choices.length) need(loadItemTicks);
    return html`<div class="pb-preview" tabindex="-1">
      <p>
        <b>${update ? this.t("pp_update", { name: p.pack.name, from: p.installed!.release, to: p.pack.release }) : this.t("pp_install", { name: p.pack.name, release: p.pack.release })}</b>
      </p>
      <p class="sub">${this.t("pp_from")} ${p.origin.owner}/${p.origin.repo}${p.origin.folder ? `/${p.origin.folder}` : ""} · ${this.t("pp_commit")} ${shortCommit(p.origin.commit)}</p>
      ${p.warnings.map((w) => html`<p class="error">${this.t(`pp_warn_${w}` as I18nKey, warningVars(p))}</p>`)}
      ${textsLines(p).map(([key, n]) => html`<p class="sub">${this.t(key, { n })}</p>`)}
      <p class="sub">
        ${[c.added.length && !choices.length ? this.t("pp_added", { n: c.added.length }) : "", c.changed.length ? this.t("pp_changed", { n: c.changed.length }) : "", c.removed.length ? this.t("pp_removed", { n: c.removed.length }) : ""]
          .filter(Boolean)
          .join(" · ")}
      </p>
      ${choices.length
        ? html`<h3d-item-ticks fold .hass=${this.hass} .items=${choices} .picks=${this._picks} ?disabled=${this._busy} @picked=${(e: CustomEvent<{ picks: ReadonlySet<string> }>) => (this._picks = e.detail.picks)}></h3d-item-ticks>`
        : nothing}
      ${update && !p.pack.kind ? html`<p class="sub">${this.t("pp_placed_hint")}</p>` : nothing}
      <div class="acts">
        <button class="fp3d-btn fp3d-primary" ?disabled=${this._busy || (!update && choices.length > 0 && !this._picks.size)} @click=${() => void this.install(entry, p.origin.commit, p.pack.release)}>${this.t(update ? "pp_do_update" : "pp_do_install")}</button>
        <button class="fp3d-btn" ?disabled=${this._busy} @click=${() => (this._preview = null)}>${this.t("cancel")}</button>
      </div>
    </div>`;
  }

  private async previewInstall(entry: IndexPack): Promise<void> {
    if (!this.hass) return;
    this._busy = true;
    this._msg = null;
    try {
      // the pack at the URL must be the one the list names (#372)
      this._preview = await previewPackFromUrl(this.hass, entry.url, entry.id);
      this._picks = firstPicks(this._preview);
    } catch (err) {
      this._msg = { ok: false, text: this.packError(err) };
    } finally {
      this._busy = false;
    }
  }

  private askFirst = (code: ConfirmCode, message: string): Promise<boolean> => askConfirm(confirmText((k, v) => this.t(k, v), this.hass?.locale?.language ?? this.hass?.language, code, message), { ok: this.t("ask_ok"), cancel: this.t("cancel") });

  /** Installs (or updates to) the release the preview showed, insisting on its commit (#189). */
  private async install(entry: IndexPack, commit: string, release: number): Promise<void> {
    if (!this.hass) return;
    const hass = this.hass;
    const items = this._preview ? pickedItems(this._preview, this._picks) : undefined;
    this._busy = true;
    try {
      const res = await askingFirst((confirm) => installPackFromUrl(hass, entry.url, confirm, commit, entry.id, items), this.askFirst);
      if (!res) return;
      this._preview = null;
      this._msg = { ok: true, text: this.t("pb_done", { name: res.name, release }) };
      await this.came(entry, res.language);
    } catch (err) {
      this._preview = null;
      this._msg = { ok: false, text: this.packError(err) };
    } finally {
      this._busy = false;
    }
  }

  private async removeEntry(entry: IndexPack): Promise<void> {
    if (!this.hass) return;
    if (!(await askConfirm(this.t(removeText(entry), { name: entry.name }), { ok: this.t("pack_remove"), cancel: this.t("cancel"), danger: true }))) return;
    this._busy = true;
    try {
      await removePack(this.hass, entry.id);
      this.added.delete(entry.id);
      if (entry.language && entry.language === languageCode(this.hass.language)) await loadLanguage(this.hass.language, this.hass, true);
      this._msg = { ok: true, text: this.t("pb_removed", { name: entry.name }) };
      this.dispatchEvent(new CustomEvent("packs-changed", { bubbles: true, composed: true }));
    } catch (err) {
      this._msg = { ok: false, text: this.t("pack_remove_failed", { error: errorText(err) }) };
    } finally {
      this._busy = false;
    }
  }

  private packError(err: unknown): string {
    return packErrorText(this.hass, err);
  }

  static styles = [
    tokens,
    controls,
    swatchCss,
    extCss,
    css`
      .pb-top {
        display: grid;
        gap: 10px;
        padding: 4px 0 12px;
      }
      :host([paged]) {
        --pa-under: var(--fp3d-bg);
      }
      :host([paged]) .pb-top {
        position: sticky;
        top: 0;
        z-index: 2;
        background: var(--fp3d-bg);
      }
      input,
      select {
        width: 100%;
        min-width: 0;
        min-height: 48px;
        padding: 6px 14px;
        box-sizing: border-box;
        border: 1px solid var(--fp3d-line);
        border-radius: 15px;
        background: var(--fp3d-chrome-solid);
        color: var(--fp3d-text);
        font: inherit;
      }
      .pb-kinds {
        display: flex;
        flex-wrap: wrap;
        gap: 2px;
        padding: 3px;
        border-radius: 18px;
        background: var(--soft);
      }
      .pb-kinds button {
        flex: 1 1 auto;
        min-height: 46px;
        padding: 4px 10px;
        border: 0;
        border-radius: 15px;
        background: none;
        font-weight: 500;
        cursor: pointer;
      }
      .pb-kinds [aria-pressed="true"] {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        font-weight: 600;
      }
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      ul + h3 {
        margin-top: 18px;
      }
      .row > .name > b {
        font-weight: 500;
      }
      .split > .row {
        min-height: 64px;
      }
      .split > .go,
      .split > .undo,
      .split > .state {
        flex: none;
        max-width: 45%;
        margin-inline: 4px 10px;
      }
      .go:not(.fp3d-primary) {
        color: var(--fp3d-accent);
      }
      .state {
        font-size: 0.9375rem;
        color: var(--fp3d-muted);
      }
      .split > .state {
        text-align: end;
      }
      .acts > .state {
        align-self: center;
      }
      .acts + h3 {
        margin-block-start: 16px;
      }
      li > .error {
        padding: 0 12px 10px 60px;
        font-size: 0.9375rem;
      }
      .pic .sw {
        height: 36px;
      }
      .pb-foot {
        margin: 18px 6px 6px;
      }
      a {
        color: var(--fp3d-accent);
      }
      .pb-note,
      .pb-msg {
        margin: 8px 6px 14px;
      }
      .pb-note {
        color: var(--fp3d-muted);
      }
      .pb-msg:focus {
        outline: none;
      }
      summary {
        min-height: 48px;
        padding: 12px 6px;
        box-sizing: border-box;
        color: var(--fp3d-muted);
        cursor: pointer;
      }
      .pb-more .in,
      .pb-offline {
        padding: 4px 6px 8px;
      }
      .pb-more summary {
        border-radius: 12px;
      }
      .pb-bar {
        display: flex;
        gap: 8px;
        margin-top: 8px;
      }
      .pb-page {
        display: grid;
        gap: 14px;
        padding: 4px 4px 8px;
      }
      .pb-page > h3 {
        margin: 0;
        font-size: 1.375rem;
        color: var(--fp3d-text);
      }
      .pb-page > .sub {
        margin-top: -10px;
      }
      .pb-back {
        justify-self: start;
      }
      .pb-previews {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
        gap: 14px 10px;
        font-size: 0.9375rem;
      }
      .pb-previews.style {
        grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
      }
      .pb-previews li {
        display: grid;
        gap: 6px;
        align-content: start;
        justify-items: center;
        text-align: center;
      }
      .pb-previews.style li {
        justify-items: stretch;
      }
      .pb-previews .sw {
        height: 72px;
        box-sizing: border-box;
        border-radius: 14px;
      }
      .pb-pic {
        width: 96px;
        height: 96px;
        max-width: 100%;
      }
      .pb-pic img {
        max-width: 100%;
        height: auto;
      }
      .pb-preview {
        display: grid;
        gap: 10px;
        padding: 14px;
        border: 1px solid var(--fp3d-line);
        border-radius: 20px;
        background: var(--fp3d-chrome-solid);
      }
      .pb-preview:focus {
        outline: none;
      }
      @container (max-width: 15rem) {
        .split {
          flex-wrap: wrap;
        }
        .split > .row {
          flex: 1 0 100%;
        }
        .split > .go,
        .split > .state {
          max-width: none;
          margin: 0 10px 10px 60px;
        }
      }
    `,
  ];
}

defineElement("h3d-pack-browser", PackBrowser);
