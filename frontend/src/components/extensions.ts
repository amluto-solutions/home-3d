// The "Extensions" page (#818): what one added to Home 3D and where to get more. From the top: updates that wait, "Get more
// packs", the own packs, what comes with Home 3D, making something of one's own, and the modules, pets and holidays. All of
// it is one kind of row that opens in place and closes with its ✕; the texts and counts of the rows are in ext-rows.ts. It
// comes with the editor bundle; what a row opens to is a chunk of its own where that saves the page a wait (editor/lazy.ts).

import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { checkPacks, fetchPackUpdates, importPackFolder, pinPack, removePack, rollbackPack, updatePlacedItems } from "../api.ts";
import { askConfirm } from "../ask.ts";
import { COLOUR_ROLES } from "../colour-roles.ts";
import { noteFar } from "../change-note.ts";
import { customItems } from "../custom-items.ts";
import { defineElement } from "../define.ts";
import { addedPacks, foldsFor, keptOpen, packHas, petsText, ROWS, shippedPacks, shipsLine, updatesRow, waitingUpdates } from "../ext-rows.ts";
import { errorText } from "../failure.ts";
import { FUN, released } from "../features.ts";
import { ISSUES_URL } from "../help.ts";
import { languageCode, loadLanguage, translate, uiLanguage, type I18nKey } from "../i18n.ts";
import { KIT_LIST } from "../kits/kit-list.ts";
import { kitFloorId, placeKitPieces } from "../kits/kit-place.ts";
import { KINDS, ROOMS } from "../library-index.ts";
import { loadItems } from "../load-items.ts";
import { loadKits } from "../load-kits.ts";
import { loadMakePack } from "../load-make-pack.ts";
import { load3d } from "../load3d.ts";
import { cleanOwnStyle, packStyle, STYLES, type CustomStyle } from "../looks.ts";
import type { Building } from "../model.ts";
import { modulesWithSettings } from "../modules.ts";
import { packErrorText } from "../pack-error.ts";
import { loadPackIndex } from "../pack-index.ts";
import { kindOfPack, type PackKind } from "../pack-kinds.ts";
import { ensureRecipes } from "../pack-recipes.ts";
import { askingFirst, confirmText, nextCheck, previewName, removeText, type ConfirmCode, type PackUpdateState, type PackUpdateStatus } from "../pack-updates.ts";
import { getPacks, packName, packOrigin, usePacksQuietly, type FurniturePack, type PackItem } from "../packs.ts";
import { renderUse, type Used } from "../pack-use.ts";
import { styleName } from "../style-names.ts";
import { packSwatch, styleSwatch, swatchCss } from "../style-swatch.ts";
import { controls, tokens } from "../styles.ts";
import { thumbFor } from "../thumbs.ts";
import { dateLanguage, uses12Hours } from "../time-format.ts";
import { formatDateTime, timeStyleOf } from "../time-text.ts";
import type { HomeAssistant } from "../types.ts";
import "./ask-dialog.ts";
import { loadPackAdder, loadPackChoice, loadPackImport, loadPets, loadSeasons, need, petsChunk, seasonsChunk } from "./editor/lazy.ts";
import { extCss } from "./ext-css.ts";
import { extIcon, type EXT_ICON } from "./ext-icons.ts";

const OPEN_KEY = "home3d.ext.open";
const FACE_PX = 96;
/** The kept picture of a pack; a new release gets a new one. */
const faceKey = (p: FurniturePack): string => `packface2|${p.id}|${p.release ?? 1}`;

/** A row that opens in place. */
interface Fold {
  key: string;
  pic: unknown;
  name: unknown;
  /** Smaller, under the name. */
  sub?: unknown;
  /** At the end of the row. */
  state?: string;
  /** How the end is said: a failure, or something to do. */
  tone?: "bad" | "go";
  /** Its `data-ext`: where a Settings search hit goes. */
  ext?: string;
  body: () => unknown;
}

export class Extensions extends LitElement {
  static properties = {
    hass: { attribute: false },
    canEdit: { attribute: false },
    card: { attribute: false },
    addLink: { attribute: false },
    packs: { attribute: false },
    building: { attribute: false },
    _error: { state: true },
    _used: { state: true },
    _kitsError: { state: true },
    _open: { state: true },
    _all: { state: true },
    _review: { state: true },
    _pics: { state: true },
    _updates: { state: true },
    _checking: { state: true },
    _updatesMsg: { state: true },
    _explain: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  /** On the editors list (#7); unset: admins are (a backend before #7). */
  declare canEdit: boolean | undefined;
  /** The row to open, scroll to and light up (a Settings search hit, #302): a `data-ext` value; null: none. */
  declare card: string | null | undefined;
  /** The query of an install link (#725): its packs are shown on top until the editor adds or closes them. */
  declare addLink: string | null | undefined;
  declare packs: FurniturePack[] | undefined;
  /** The plan (the fun extras keep their settings in it, e.g. the pets). */
  declare building: Building | null | undefined;
  /** What went wrong, and in which part of the page it is said. */
  /** What "Use it" changed last: "Undo" goes back (#837). */
  declare _used: Used | null;
  private declare _error: { at: "packs" | "make"; text: string } | null;
  private declare _kitsError: string | null;
  /** The open rows. */
  private declare _open: ReadonlySet<string>;
  /** Every added pack is shown, not the first few. */
  private declare _all: boolean;
  /** The last removed holiday rule, offered back for a few seconds (#339). */
  /** The update looked at (#189), and the open row it is in. */
  private declare _review: { at: string; id: string; url: string } | null;
  /** The picture of each furniture pack. */
  private declare _pics: ReadonlyMap<string, string>;
  /** Pack updates (#26): settings, pins, previous releases and the placed items with an update. */
  private declare _updates: PackUpdateStatus | null;
  private declare _checking: boolean;
  private declare _updatesMsg: { ok: boolean; text: string } | null;
  /** Help is on: a line under the parts says what they are for. */
  private declare _explain: boolean;
  /** Rows a search hit opened: they are not remembered for the next visit. */
  private lent = new Set<string>();
  private shownCard: string | null = null;

  constructor() {
    super();
    this._error = null;
    this._used = null;
    this._kitsError = null;
    this._all = false;
    this._review = null;
    this._pics = new Map();
    this._updates = null;
    this._checking = false;
    this._updatesMsg = null;
    this._explain = false;
    let open: unknown = [];
    try {
      open = JSON.parse(localStorage.getItem(OPEN_KEY) ?? "[]");
    } catch {
      // nothing remembered
    }
    this._open = new Set(keptOpen(open));
  }

  private toggleOpen(key: string): void {
    const next = new Set(this._open);
    if (!next.delete(key)) next.add(key);
    this._open = next;
    this.lent.delete(key);
    if (this._review?.at === key) this._review = null;
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify(keptOpen([...next].filter((k) => !this.lent.has(k)))));
    } catch {
      // a private window: it stays open for this visit only
    }
  }

  protected willUpdate(changed: Map<string, unknown>): void {
    if (!changed.has("card") || !this.card) return;
    this.shownCard = null;
    const folds = foldsFor(this.card, modulesWithSettings()).filter((k) => !this._open.has(k));
    for (const k of folds) this.lent.add(k);
    if (folds.length) this._open = new Set([...this._open, ...folds]);
  }

  /** The update status is fetched when the page opens and again whenever the packs or the plan change. */
  protected updated(changed: Map<string, unknown>): void {
    const first = changed.has("hass") && !this._updates && !this.updatesLoading && !this.updatesTried;
    if (this.hass && (first || changed.has("packs") || changed.has("building"))) void this.loadUpdates();
    if (changed.has("packs")) void this.findPictures();
    // a Settings search hit points at a row (#302): it is open, now it is brought in view and lit up; a holiday's row loads late, so this waits for it
    const card = this.card && this.card !== this.shownCard ? this.renderRoot.querySelector<HTMLElement>(`[data-ext="${CSS.escape(this.card)}"]`) : null;
    if (card) {
      this.shownCard = this.card!;
      card.scrollIntoView?.({ block: "start" });
      card.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
      card.classList.add("flash");
      setTimeout(() => card.classList.remove("flash"), 2500);
    }
  }

  /** A picture for each furniture pack (#857): the one kept in this browser, or drawn once the page is idle. */
  private async findPictures(): Promise<void> {
    const bare: FurniturePack[] = [];
    const pics = new Map<string, string>();
    for (const p of this.packs ?? []) {
      if (p.custom || kindOfPack(p) !== "furniture" || !p.items.length) continue;
      const url = await thumbFor(faceKey(p), async () => null);
      if (url) pics.set(p.id, url);
      else bare.push(p);
    }
    if (pics.size) this._pics = new Map([...this._pics, ...pics]);
    if (!bare.length || this.drawing) return;
    this.drawing = true;
    const draw = () => void this.drawPictures(bare).finally(() => (this.drawing = false));
    if (typeof requestIdleCallback === "function") requestIdleCallback(draw, { timeout: 3000 });
    else setTimeout(draw, 500);
  }

  private drawing = false;

  /** Draws the item that stands for each pack in the pack list; without a list its first item, which is not kept. */
  private async drawPictures(packs: FurniturePack[]): Promise<void> {
    const hass = this.hass;
    if (!hass) return;
    // the list is asked for only when a pack came from there: what ships with Home 3D needs no network
    const listed = packs.some((p) => !p.bundled) ? await loadPackIndex(hass).catch(() => null) : null;
    const chosen = packs.map((p) => {
      const face = listed?.packs.find((l) => l.id === p.id)?.thumbnail;
      const item = p.items.find((i) => i.id === face);
      return { p, id: (item ?? p.items[0]!).id, keep: !!item || !!p.bundled };
    });
    try {
      // opened by its address, this page is the first here to need the items
      usePacksQuietly(this.packs ?? []);
      await ensureRecipes(hass, chosen.map(({ p, id }) => `pack:${p.id}:${id}`));
      const { itemPicture } = await load3d();
      for (const { p, id, keep } of chosen) {
        const item = getPacks().find((x) => x.id === p.id)?.items.find((i) => i.id === id);
        if (!item?.parts?.length) continue;
        const draw = async () => itemPicture(item as PackItem, FACE_PX);
        const url = keep ? await thumbFor(faceKey(p), draw) : await draw();
        if (url) this._pics = new Map([...this._pics, [p.id, url]]);
        // one at a time: a press is answered between two of them
        await new Promise((go) => setTimeout(go));
      }
    } catch {
      // no pictures here (no WebGL): the icons stay
    }
  }

  private updatesLoading = false;
  /** Asked once already: a failed answer is not asked for again on every state change of Home Assistant (#200). */
  private updatesTried = false;
  private updatesSeq = 0;

  private async loadUpdates(): Promise<void> {
    if (!this.hass) return;
    this.updatesLoading = true;
    this.updatesTried = true;
    const seq = ++this.updatesSeq;
    try {
      const got = await fetchPackUpdates(this.hass);
      if (seq === this.updatesSeq) this._updates = got;
    } catch {
      // a backend before #26: no updates section
      if (seq === this.updatesSeq) this._updates = null;
    } finally {
      if (seq === this.updatesSeq) this.updatesLoading = false;
    }
  }

  /** Runs a change of the update state; its answer is the new status, a failure is shown in the section. */
  private async updatesCall(fn: (hass: HomeAssistant) => Promise<PackUpdateStatus | void>, packsChanged = false): Promise<void> {
    if (!this.hass) return;
    this._updatesMsg = null;
    try {
      const status = await fn(this.hass);
      if (status) this._updates = status;
      if (packsChanged) this.dispatchEvent(new CustomEvent("packs-changed", { bubbles: true, composed: true }));
    } catch (err) {
      this._updatesMsg = { ok: false, text: packErrorText(this.hass, err) };
    }
  }

  private async checkNow(): Promise<void> {
    if (!this.hass || this._checking) return;
    this._checking = true;
    this._updatesMsg = null;
    try {
      const res = await checkPacks(this.hass);
      this._updates = res;
      // installed by the check (auto-update on) or waiting for an editor to review them (#189)
      const waiting = res.packs.filter((p) => p.available).length;
      this._updatesMsg = { ok: true, text: this.t("upd_checked", { n: res.installed.length + waiting }) };
      if (res.installed.length) this.dispatchEvent(new CustomEvent("packs-changed", { bubbles: true, composed: true }));
    } catch (err) {
      this._updatesMsg = { ok: false, text: packErrorText(this.hass, err) };
    } finally {
      this._checking = false;
    }
  }

  private updateItems(types?: string[]): void {
    void this.updatesCall(async (hass) => {
      await updatePlacedItems(hass, types);
      // the plan changed in Home Assistant: the open views hear of the new revision and load it
      return fetchPackUpdates(hass);
    });
  }

  private time(seconds: number | Date | null | undefined): string {
    if (seconds == null) return "–";
    const date = seconds instanceof Date ? seconds : new Date(seconds * 1000);
    return formatDateTime(date, timeStyleOf(this.hass), "medium");
  }

  /** The question for an import the backend asks about first (an older release, a pinned pack). */
  private askConfirm = (code: ConfirmCode, message: string): Promise<boolean> => this.ask(confirmText((k, v) => this.t(k, v), this.hass?.locale?.language ?? this.hass?.language, code, message), this.t("ask_ok"));

  /** A yes / no question in the app's own dialog (#59); a warning when `ok` deletes or overwrites. */
  private ask(text: string, ok: string, danger = false): Promise<boolean> {
    return askConfirm(text, { ok, cancel: this.t("cancel"), danger });
  }

  private get isEditor(): boolean {
    return this.canEdit ?? this.hass?.user?.is_admin ?? false;
  }

  private t = (key: I18nKey, vars?: Record<string, string | number>): string => translate(this.hass, key, vars);

  private send(type: string, detail?: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  protected render() {
    return html`<div class="page">
      <h2 tabindex="-1">${this.t("ext_tab")}</h2>
      ${this.addLink && this.isEditor ? this.renderAdder(this.addLink) : nothing} ${this.renderWaiting()} ${this.renderMore()} ${this.renderPacks()} ${this.renderShips()} ${this.renderMake()}
      ${this.renderSources()} ${this.renderExtras()}
      <footer>
        <button class="fp3d-btn" aria-pressed=${this._explain} @click=${() => this.toggleHelp()}>${this.t("hint_help")}</button>
        <a class="fp3d-btn" href=${ISSUES_URL} target="_blank" rel="noopener">${this.t("help_issue")}</a>
      </footer>
    </div>`;
  }

  private toggleHelp(): void {
    this._explain = !this._explain;
    if (this._explain) this.scrollTop = 0;
  }

  /** A line of explanation, only while Help is on. */
  private hint = (key: I18nKey, vars?: Record<string, string | number>): unknown => (this._explain ? html`<p class="sub">${this.t(key, vars)}</p>` : nothing);

  // ---- the rows

  /** A row that opens in place; open, its arrow is the ✕ that closes it. */
  private fold(f: Fold): TemplateResult {
    const open = this._open.has(f.key);
    return html`<div class="fold ${open ? "open" : ""}" data-ext=${f.ext ?? nothing}>
      <button class="row" aria-expanded=${open} @click=${() => this.toggleOpen(f.key)}>
        ${f.pic}<span class="name">${f.name}${f.sub ? html`<small>${f.sub}</small>` : nothing}</span>${f.state ? html`<small class=${f.tone ?? ""}>${f.state}</small>` : nothing}${extIcon(open ? "x" : "right", 18, "end")}
      </button>
      ${open ? html`<div class="in">${f.body()}</div>` : nothing}
    </div>`;
  }

  /** A row that does something at once. */
  private row(pic: unknown, name: string, go: () => void, state = "", ext?: string): TemplateResult {
    return html`<button class="row" data-ext=${ext ?? nothing} @click=${go}>
      ${pic}<span class="name">${name}</span>${state ? html`<small>${state}</small>` : nothing}${extIcon("right", 18, "end")}
    </button>`;
  }

  /** A row that only tells. */
  private line(pic: unknown, name: string, state = "", ext?: string): TemplateResult {
    return html`<div class="row" data-ext=${ext ?? nothing}>${pic}<span class="name">${name}</span>${state ? html`<small>${state}</small>` : nothing}</div>`;
  }

  /** A row that is a switch (#248: the fun extras have theirs here alone; Settings' search still finds them). */
  private funSwitch = (on: boolean, label: string, set: (on: boolean) => void, disabled = false, pic: unknown = nothing): TemplateResult =>
    html`<button class="row" role="switch" aria-checked=${on} ?disabled=${disabled} @click=${() => set(!on)}>${pic}<span class="name">${label}</span><span class="knob"></span></button>`;

  private pic(icon: keyof typeof EXT_ICON): TemplateResult {
    return html`<span class="pic">${extIcon(icon)}</span>`;
  }

  /** What a row opens to when it is a chunk of its own: it is drawn once its code is there. */
  private lazyPart<T>(chunk: () => T | null, load: () => Promise<void>, draw: (part: T) => unknown): unknown {
    const here = chunk();
    if (here) return draw(here);
    load().then(
      () => this.requestUpdate(),
      (err: unknown) => console.error("Home 3D: a part of the page failed to load", err),
    );
    return html`<p class="sub" role="status">${this.t("loading")}</p>`;
  }

  // ---- 1: updates that wait, and the packs of an install link

  /** The packs of an install link (#725), first on the page: a preview, and nothing more until its button is pressed. */
  private renderAdder(link: string) {
    need(loadPackAdder);
    return html`<section class="list add" data-ext="add">
      <h3d-pack-adder .hass=${this.hass} .link=${link} .packs=${this.packs} @adder-close=${() => this.renderRoot.querySelector<HTMLElement>("h2")?.focus()}></h3d-pack-adder>
    </section>`;
  }

  private renderWaiting() {
    const w = waitingUpdates(this._updates);
    if (!w.n || !this.isEditor) return nothing;
    const open = this._open.has("waits");
    const first = w.packs[0];
    return html`<section class="list waits">
      <div class="fold ${open ? "open" : ""}">
        <div class="split">
          <button class="row" aria-expanded=${open} @click=${() => this.toggleOpen("waits")}>
            ${this.pic("update")}<span class="name">${w.n === 1 ? this.t("ext_updates_one") : this.t("ext_updates", { n: w.n })}</span>${extIcon(open ? "x" : "right", 18, "end")}
          </button>
          ${open
            ? nothing
            : html`<button
                class="fp3d-btn fp3d-primary"
                @click=${() => {
                  if (!first) return this.updateItems(w.items.map((i) => i.type));
                  this.toggleOpen("waits");
                  this.look("waits", first);
                }}
              >
                ${this.t("upd_update")}
              </button>`}
        </div>
        ${open
          ? html`<div class="in">
              ${w.packs.map((s) => html`<div class="facts"><b>${this.packs?.find((p) => p.id === s.id)?.name ?? s.id}</b>${this.renderState(s, "waits")}</div>`)}
              ${w.items.map(
                (i) => html`<div class="pick">
                  <span class="facts"
                    ><b>${previewName({ id: i.item, name: i.name }, this.hass?.language ?? "en")}</b
                    ><span class="sub">${i.release === i.new_release ? this.t("upd_item_same", { to: i.new_release, n: i.placed }) : this.t("upd_item", { from: i.release, to: i.new_release, n: i.placed })}</span
                    >${i.note ? html`<span class="sub">${i.note}</span>` : nothing}</span
                  >
                  <button class="fp3d-btn" @click=${() => this.updateItems([i.type])}>${this.t("upd_update")}</button>
                </div>`,
              )}
              ${w.items.length > 1 ? html`<div class="acts"><button class="fp3d-btn fp3d-primary" @click=${() => this.updateItems(w.items.map((i) => i.type))}>${this.t("upd_update_all", { n: w.items.length })}</button></div>` : nothing}
              ${this.renderUpdatesMsg()}
            </div>`
          : this._updatesMsg?.ok === false
            ? html`<div class="in">${this.renderUpdatesMsg()}</div>`
            : nothing}
      </div>
    </section>`;
  }

  // ---- 2: more packs

  private renderMore() {
    if (!this.isEditor) return nothing;
    const go = (kind: PackKind) => () => this.send("open-packs", { kind });
    // the texts are those of the lists of styles and languages, where the "…" tells them from a choice
    const more = (key: I18nKey) => this.t(key).replace(/\s*…$/, "");
    return html`<section class="more">
      <button class="main fp3d-primary" data-ext="more" @click=${go("furniture")}>${extIcon("plus", 26)}<span>${this.t("ext_more")}</span></button>
      <button class="fp3d-btn" data-ext="styles" @click=${go("style")}>${more("more_style")}</button>
      <button class="fp3d-btn" data-ext="languages" @click=${go("language")}>${more("more_language")}</button>
    </section>`;
  }

  // ---- 3 and 4: the packs

  private renderPacks() {
    const all = addedPacks(this.packs, this._updates);
    const shown = this._all || all.length <= ROWS + 1 ? all : all.slice(0, ROWS);
    return html`<section data-ext="packs">
      <h3 tabindex="-1">${this.t("ext_yours")}</h3>
      ${all.length
        ? html`<div class="list">
            ${shown.map((p) => this.packRow(p))}
            ${shown.length < all.length ? this.row(this.pic("plus"), this.t("pb_all_packs"), () => (this._all = true), String(all.length)) : nothing}
          </div>`
        : html`<p class="none">${this.t(this.isEditor ? "ext_yours_none" : "ext_none")}</p>`}
      ${this.hint("ext_yours_hint")} ${this.renderError("packs")}
    </section>`;
  }

  private renderShips() {
    const s = shippedPacks(this.packs);
    return html`<section class="list">
      ${this.fold({
        key: "ships",
        ext: "ships",
        pic: this.pic("house"),
        name: this.t("pb_bundled"),
        sub: shipsLine(s, this.t.bind(this)),
        body: () => html`${s.furniture.length ? html`<h4>${this.t("packs")}</h4><div class="rows">${s.furniture.map((p) => this.packRow(p))}</div>` : nothing}
          <h4>${this.t("styles_title")}</h4>
          <div class="swatches">${STYLES.map((x) => html`<span>${styleSwatch(x)}${styleName(this.hass, x)}${renderUse(this, { kind: "style", id: x.id }, styleName(this.hass, x))}</span>`)}</div>
          ${this.hint("looks_hint")}
          <h4>${this.t("languages")}</h4>
          <div class="rows">${this.line(html`<span class="pic code" aria-hidden="true">en</span>`, "English")}${s.languages.map((p) => this.packRow(p))}</div>
          ${this.hint("languages_hint")}`,
      })}
    </section>`;
  }

  private packPic(p: FurniturePack): TemplateResult {
    if (p.kind === "language") return html`<span class="pic code" aria-hidden="true">${(p.language ?? "?").slice(0, 2)}</span>`;
    const style = p.kind === "style" ? p.styles?.[0] : undefined;
    if (style) return html`<span class="pic" aria-hidden="true">${packSwatch(p, style)}</span>`;
    const url = this._pics.get(p.id);
    return url ? html`<span class="pic"><img src=${url} alt="" /></span>` : this.pic("sofa");
  }

  private packRow(p: FurniturePack): TemplateResult {
    const state = this._updates?.packs.find((s) => s.id === p.id);
    const waits = this.isEditor && !!state?.available && !state.pinned;
    const key = `pack:${p.id}`;
    return this.fold({
      key,
      pic: this.packPic(p),
      name: p.kind === "language" ? html`<span lang=${p.language ?? nothing}>${p.name}</span>` : packName(p, this.hass?.language ?? "en"),
      state: state?.error ? this.t("ext_check_failed") : waits ? this.t("upd_update") : packHas(p, this.t, uiLanguage(this.hass)),
      tone: state?.error ? "bad" : waits ? "go" : undefined,
      body: () => this.packDetails(p, state, key),
    });
  }

  /** Everything about one pack: what is in it, whose it is, its updates, and taking it out again. */
  private packDetails(p: FurniturePack, state: PackUpdateState | undefined, key: string) {
    const lang = this.hass?.language ?? "en";
    const origin = packOrigin(p);
    const mine = this.isEditor && !p.bundled;
    if (mine && kindOfPack(p) === "furniture") need(loadPackChoice);
    const about =
      p.kind === "language"
        ? `${this.t("lang_pack_texts", { language: p.language ?? "?", n: p.texts ?? 0, publisher: p.publisher })}${p.language === languageCode(lang) ? ` · ${this.t("lang_pack_shown")}` : ""}`
        : p.kind === "style"
          ? this.t("looks_by", { n: p.styles?.length ?? 0, publisher: p.publisher })
          : this.t(p.total ? "pack_by_some" : "pack_by", { publisher: p.publisher, n: p.items.length, total: p.total ?? 0 });
    return html`${p.kind === "style" ? html`<div class="swatches">${(p.styles ?? []).map((s) => html`<span>${packSwatch(p, s)}${previewName(s, lang)}${renderUse(this, { kind: "style", id: packStyle(p, s).id }, previewName(s, lang))}</span>`)}</div>` : nothing}
      ${p.language ? html`<div class="acts">${renderUse(this, { kind: "language", id: p.language }, p.name)}</div>` : nothing}
      ${state ? this.renderState(state, key) : nothing}
      <div class="facts sub">
        <span>${about}</span>
        <span>${[`v${p.release ?? 1}`, p.licence ? this.t("pack_licence", { licence: p.licence }) : ""].filter(Boolean).join(" · ")}</span>
        ${origin ? html`<span>${this.t("pack_from")} <a href=${origin.url} target="_blank" rel="noreferrer noopener">${origin.label}</a></span>` : nothing}
      </div>
      ${this.isEditor && state
        ? html`<div class="rows">${this.funSwitch(state.pinned, this.t("pack_pin"), (pinned) => void this.updatesCall((hass) => pinPack(hass, p.id, pinned).then((s) => (noteFar(`pin:${p.id}`, !pinned, pinned), s))))}</div>
            ${this._updatesMsg?.ok === false ? this.renderUpdatesMsg() : nothing}
            ${this.hint("pack_pin_hint")}`
        : nothing}
      ${mine && kindOfPack(p) === "furniture" ? html`<h3d-pack-choice roomy .hass=${this.hass} .pack=${p} @pack-remove=${() => void this.deletePack(p)}></h3d-pack-choice>` : nothing}
      ${this.isEditor && (mine || state?.previous_release != null)
        ? html`<div class="acts">
            ${state?.previous_release != null ? html`<button class="fp3d-btn" @click=${() => void this.goBack(p, state.previous_release!)}>${this.t("pack_rollback", { release: state.previous_release })}</button>` : nothing}
            ${mine ? html`<button class="fp3d-btn fp3d-danger" aria-label=${`${this.t("pack_remove")}: ${p.name}`} @click=${() => void this.deletePack(p)}>${this.t("pack_remove")}</button>` : nothing}
          </div>`
        : nothing}`;
  }

  private async goBack(p: FurniturePack, release: number): Promise<void> {
    if (await this.ask(this.t("pack_rollback_confirm", { name: p.name, release }), this.t("ask_ok"))) await this.updatesCall((hass) => rollbackPack(hass, p.id), true);
  }

  /** What the last check found about a pack (#26), with the way to look at a new release (#189). `at`: the row this is in. */
  private renderState(s: PackUpdateState, at: string) {
    if (s.error) return html`<p class="error">${this.t("pack_check_error", { detail: s.error })}</p>`;
    if (!s.available) {
      if (s.unlisted) return html`<p class="sub">${this.t("pack_unlisted")}</p>`;
      return s.latest_release != null && s.latest_release > s.release ? html`<p class="sub">${this.t("pack_latest", { release: s.latest_release })}</p>` : nothing;
    }
    const url = this.updateUrl(s);
    const review = this._review?.at === at && this._review.id === s.id ? this._review : null;
    if (review) need(loadPackImport);
    // the preview says these itself
    return html`${review
        ? nothing
        : html`<p>${this.t("pack_available", { release: s.available.release })}</p>
            ${s.available.note ? html`<p class="sub">${s.available.note}</p>` : nothing}`}
      ${s.held ? html`<p class="error">${this.t(`upd_held_${s.held.reason}`, { to: s.held.to ?? "", items: (s.held.items ?? []).join(", ") })}</p>` : nothing}
      ${review
        ? html`<h3d-pack-import .hass=${this.hass} .review=${review.url} @review-close=${() => (this._review = null)}></h3d-pack-import>`
        : this.isEditor && url
          ? html`<div class="acts"><button class="fp3d-btn fp3d-primary" @click=${() => this.look(at, s)}>${this.t("pack_review_update")}</button></div>`
          : nothing}`;
  }

  private updateUrl(s: PackUpdateState): string | undefined {
    return s.available?.url ?? this.packs?.find((p) => p.id === s.id)?.source?.origin?.url;
  }

  private look(at: string, s: PackUpdateState): void {
    const url = this.updateUrl(s);
    this._review = url ? { at, id: s.id, url } : null;
  }

  private async deletePack(pack: FurniturePack): Promise<void> {
    if (!this.hass || !(await this.ask(this.t(removeText(pack), { name: packName(pack, this.hass.language ?? "en") }), this.t("pack_remove"), true))) return;
    try {
      await removePack(this.hass, pack.id);
    } catch (err) {
      this._error = { at: "packs", text: this.t("pack_remove_failed", { error: errorText(err) }) };
      return;
    }
    this._error = null;
    await this.packsChanged(pack.language);
    // its row goes: the focus stays in the list
    this.renderRoot?.querySelector<HTMLElement>('[data-ext="packs"] h3')?.focus();
  }

  private renderError(at: "packs" | "make") {
    return this._error?.at === at ? html`<p class="error" role="alert">${this._error.text}</p>` : nothing;
  }

  // ---- 5: something of one's own

  /** The own styles as a pack, a new language and a check of what was made (#787, #792), the household's own items (#13) and
   * the kits (#595: furniture built to measure with a form and a live picture). Editors only. */
  private renderMake() {
    if (!this.isEditor) return nothing;
    const own = customItems(this.packs);
    const kits = own.filter((i) => i.kit).length;
    const count = (n: number) => (n ? this.t("item_picker_count", { n }) : "");
    return html`<section data-ext="make">
      <h3>${this.t("ext_make")}</h3>
      <div class="list">
        ${this.row(this.pic("share"), this.t("mp_share_styles"), () => void this.openMake("style"))} ${this.row(this.pic("globe"), this.t("mp_start_language"), () => void this.openMake("language"))}
        ${this.row(this.pic("check"), this.t("mp_check"), () => void this.openMake("check"))} ${this.row(this.pic("pencil"), this.t("own_items_title"), () => void this.openItemEditor(), count(own.length), "items")}
        ${this.fold({
          key: "kits",
          ext: "kits",
          pic: this.pic("ruler"),
          name: this.t("kit_title"),
          sub: this.t("ext_kits_sub"),
          state: count(kits),
          body: () => html`<div class="rows">
              ${KIT_LIST.map((k) => this.row(html`<span class="pic" aria-hidden="true">${k.icon}</span>`, this.t("kit_new", { kit: this.t(`kit_${k.id}` as I18nKey) }), () => void this.openKits(k.id)))}
              ${kits ? this.row(this.pic("folder"), this.t("kit_open_list"), () => void this.openKits(null)) : nothing}
            </div>
            ${this._kitsError ? html`<p class="error" role="alert">${this._kitsError}</p>` : nothing}`,
        })}
      </div>
      ${this.hint("own_items_hint", { n: own.length })} ${this.renderError("make")}
    </section>`;
  }

  private async openKits(kit: string | null): Promise<void> {
    const hass = this.hass;
    if (!hass) return;
    try {
      const bundle = await loadKits();
      bundle.openKitEditor({
        hass,
        hassSource: () => this.hass,
        t: (key, vars) => translate(this.hass, key as I18nKey, vars),
        items: customItems(this.packs),
        building: this.building ?? null,
        // a kitchen goes on the floor with the kitchen, a wardrobe on the one with a bedroom, a bathroom on the one with a
        // bathroom (the form can pick another floor, the kit's own area another room)
        floorId: kitFloorId(this.building?.floors ?? [], kit),
        changed: () => this.dispatchEvent(new CustomEvent("packs-changed", { bubbles: true, composed: true })),
        ...(kit ? { kit } : {}),
        from: this,
        // a kit of several pieces (#597: a kitchen's runs) placed along its walls on the floor it was measured for
        place: (pieces, floorId) => {
          void ensureRecipes(
            hass,
            pieces.map((p) => p.type),
          );
          this.editBuilding((b) => {
            const floor = b.floors.find((f) => f.id === floorId) ?? b.floors[0];
            if (floor) placeKitPieces(floor, pieces);
          });
        },
      });
      this._kitsError = null;
    } catch (err) {
      this._kitsError = String((err as Error)?.message ?? err);
    }
  }

  private async openItemEditor(): Promise<void> {
    const hass = this.hass;
    if (!hass) return;
    try {
      const bundle = await loadItems();
      bundle.openItemEditor({
        hass,
        hassSource: () => this.hass,
        t: (key, vars) => translate(this.hass, key as I18nKey, vars),
        items: customItems(this.packs),
        kinds: KINDS,
        rooms: ROOMS,
        roles: COLOUR_ROLES,
        changed: () => this.dispatchEvent(new CustomEvent("packs-changed", { bubbles: true, composed: true })),
        from: this,
      });
      this._error = null;
    } catch (err) {
      this._error = { at: "make", text: String((err as Error)?.message ?? err) };
    }
  }

  private async openMake(what: "style" | "language" | "check"): Promise<void> {
    const hass = this.hass;
    if (!hass) return;
    try {
      const bundle = await loadMakePack();
      const base = { t: (key: string, vars?: Record<string, string | number>) => this.t(key as I18nKey, vars), lang: uiLanguage(hass), from: this };
      const texts = (language: string, without?: string) => hass.callWS<{ packs: string[]; strings: Record<string, string> }>({ type: "home_3d/languages/get", language, ...(without ? { without } : {}) });
      if (what === "style") {
        const styles = (this.building?.settings.styles_custom ?? []).map((s) => cleanOwnStyle(s)).filter((s): s is CustomStyle => !!s);
        bundle.openStylePack({ ...base, styles });
      } else if (what === "language") bundle.openLanguagePack({ ...base, texts, check: () => void this.openMake("check") });
      else
        bundle.openCheckPack({
          ...base,
          texts,
          install: (files) => this.tryPack(files),
          remove: async (id) => {
            const language = this.packs?.find((p) => p.id === id)?.language;
            await removePack(hass, id);
            await this.packsChanged(language);
          },
          errorText: (err) => packErrorText(this.hass, err),
        });
      this._error = null;
    } catch (err) {
      this._error = { at: "make", text: this.t("share_failed", { error: errorText(err) }) };
    }
  }

  /** A pack somebody makes, put into this home to look at. The same release again is no question while one tries it. */
  private async tryPack(files: Record<string, string>): Promise<boolean> {
    const hass = this.hass!;
    const mine = (code: ConfirmCode): boolean => {
      const id = (JSON.parse(files["pack.json"]!) as { id?: string }).id;
      const here = this.packs?.find((p) => p.id === id);
      return (code === "same_release" || code === "older_release") && !!here && !here.bundled && !packOrigin(here);
    };
    const res = await askingFirst((confirm) => importPackFolder(hass, files, confirm), (code, message) => mine(code) || this.askConfirm(code, message));
    if (res) await this.packsChanged(res.language);
    return !!res;
  }

  private async packsChanged(language: string | undefined): Promise<void> {
    await this.languageChanged(language);
    this.dispatchEvent(new CustomEvent("packs-changed", { bubbles: true, composed: true }));
  }

  /** A language pack of the language shown came or went: the page loads its texts again before it draws anew. */
  private async languageChanged(language: string | undefined): Promise<void> {
    if (this.hass && language && language === languageCode(this.hass.language)) await loadLanguage(this.hass.language, this.hass, true);
  }

  // ---- 6 and 7: a pack from elsewhere, and how the packs keep up to date

  private renderSources() {
    const status = this._updates;
    const day = (d: Date) => d.toLocaleDateString(dateLanguage(this.hass), { day: "numeric", month: "short" });
    const about = status && updatesRow(status, new Date(), this.t, day);
    if (!this.isEditor && !about) return nothing;
    return html`<section class="list">
      ${this.isEditor
        ? this.fold({
            key: "from",
            ext: "from",
            pic: this.pic("file"),
            name: this.t("ext_from"),
            body: () => {
              need(loadPackImport);
              return html`<h3d-pack-import .hass=${this.hass}></h3d-pack-import>${this.hint("packs_hint")}`;
            },
          })
        : nothing}
      ${status && about
        ? this.isEditor
          ? this.fold({ key: "updates", ext: "updates", pic: this.pic("update"), name: about.title, ...(about.bad ? { state: about.state, tone: "bad" as const } : { sub: about.state }), body: () => this.updatesDetails(status) })
          : this.line(this.pic("update"), about.title, about.state, "updates")
        : nothing}
    </section>`;
  }

  /** How often packs are checked, the checks themselves, and the placed items whose release is kept (#26). */
  private updatesDetails(status: PackUpdateStatus) {
    const { settings } = status;
    const next = nextCheck(settings);
    const kept = status.items.filter((i) => i.pinned);
    return html`<div class="facts sub">
        <span>${this.t("upd_last_check", { time: this.time(status.last_check) })}</span>
        ${next ? html`<span>${this.t("upd_next_check", { time: this.time(next) })}</span>` : nothing}
        ${status.backoff_until ? html`<span>${this.t("upd_backoff", { time: this.time(status.backoff_until) })}</span>` : nothing}
        ${kept.map((i) => html`<span>${previewName({ id: i.item, name: i.name }, this.hass?.language ?? "en")} · ${this.t("upd_item", { from: i.release, to: i.new_release, n: i.placed })} · ${this.t("upd_pinned")}</span>`)}
      </div>
      <div class="acts"><button class="fp3d-btn" ?disabled=${this._checking} @click=${() => this.checkNow()}>${this.t(this._checking ? "upd_checking" : "upd_check_now")}</button></div>
      ${this.renderUpdatesMsg()}
      <div class="rows">
        ${this.row(nothing, this.t("upd_frequency"), () => this.send("open-settings", { section: "packs", id: "pack_updates.frequency" }), this.t(`upd_freq_${settings.frequency}`))}
      </div>
      ${this.hint("upd_intro")}`;
  }

  private renderUpdatesMsg() {
    const m = this._updatesMsg;
    return m ? html`<p class=${m.ok ? "notice" : "error"} role=${m.ok ? "status" : "alert"}>${m.text}</p>` : nothing;
  }

  // ---- 8: modules, pets, holidays

  private renderExtras() {
    const b = this.building;
    const modules = this.renderModules();
    const shown = FUN.filter((f) => released(f));
    if (!b || (!shown.length && modules === nothing)) return nothing;
    return html`<section data-ext="fun">
      <h3>${this.t("fun_title")}</h3>
      <div class="list">
        ${modules} ${shown.map((f) => (f === "fun_seasons" ? this.renderSeasons(b) : this.renderPets(b)))}
        ${this.isEditor && this.building ? this.funSwitch(this.building.settings.easter_eggs !== false, this.t("st_easter_eggs"), (on) => this.editBuilding((x) => (x.settings.easter_eggs = on)), false, this.pic("spark")) : nothing}
      </div>
      ${this.hint("st_easter_eggs_hint")}
    </section>`;
  }

  private renderPets(b: Building) {
    const state = petsText(b.settings.pets, this.t);
    const pic = this.pic("paw");
    if (!this.isEditor) return state ? this.line(pic, this.t("fun_name_pets"), state, "pets") : nothing;
    return this.fold({
      key: "pets",
      ext: "pets",
      pic,
      name: this.t("fun_name_pets"),
      state: state || this.t("pet_add"),
      body: () => html`${this.hint("fun_feature_pets")}
        ${this.lazyPart(petsChunk, loadPets, (m) => m.petsForm({ building: b, t: this.t, open: this._open, toggle: (key) => this.toggleOpen(key), funSwitch: this.funSwitch, hint: this.hint, edit: (fn) => this.editBuilding(fn) }))}`,
    });
  }

  /** The holidays (#239, #287): the row says which one is on or next, so their part loads with the page. */
  private renderSeasons(b: Building) {
    const t = (key: string, vars?: Record<string, string | number>) => this.t(key as I18nKey, vars);
    const here = seasonsChunk();
    if (!here) this.lazyPart(seasonsChunk, loadSeasons, () => nothing);
    const state = here?.seasonsState(b.settings, new Date(), t) ?? "";
    const pic = this.pic("tree");
    if (!this.isEditor) return this.line(pic, this.t("fun_name_seasons"), state, "holidays");
    return this.fold({
      key: "holidays",
      ext: "holidays",
      pic,
      name: this.t("fun_name_seasons"),
      state,
      body: () =>
        this.lazyPart(seasonsChunk, loadSeasons, (m) =>
          m.seasonsForm({
            building: b,
            lang: dateLanguage(this.hass),
            h12: uses12Hours(this.hass?.locale, this.hass?.language),
            open: this._open,
            t,
            toggle: (key) => this.toggleOpen(key),
            funSwitch: this.funSwitch,
            hint: (key) => this.hint(key as I18nKey),
            edit: (fn) => this.editBuilding(fn),
          }),
        ),
    });
  }

  /**
   * Each extension's own settings (#248): a row per extension with settings, opened in place. The editor draws the fields,
   * as it draws a module's fields in its forms (this page comes with the editor bundle, so <h3d-editor> is there).
   */
  private renderModules() {
    const hass = this.hass;
    const ids = hass && this.building ? modulesWithSettings() : [];
    if (!hass || !ids.length) return nothing;
    return ids.map((id) => {
      const pack = getPacks().find((p) => p.id === id);
      return this.fold({
        key: `mod:${id}`,
        ext: "modules",
        pic: this.pic("puzzle"),
        name: pack ? packName(pack, hass.language ?? "en").replace(/^(Modul|Module):\s*/i, "") : id,
        state: this.t("ext_module_settings"),
        body: () => html`<h3d-editor
          class="fields-of"
          .topic=${`module:${id}`}
          .hass=${hass}
          .building=${this.building}
          .canEdit=${this.canEdit}
          .packs=${this.packs}
          .narrow=${true}
          @building-changed=${(e: CustomEvent<{ building: Building }>) => {
            e.stopPropagation();
            this.send("building-edit", e.detail.building);
          }}
        ></h3d-editor>`,
      });
    });
  }

  /** A changed plan goes to the panel, which saves it. */
  private editBuilding(fn: (b: Building) => void): void {
    if (!this.building) return;
    const next = structuredClone(this.building);
    fn(next);
    this.dispatchEvent(new CustomEvent("building-edit", { detail: next, bubbles: true, composed: true }));
  }

  static styles = [
    tokens,
    controls,
    swatchCss,
    extCss,
    css`
      :host {
        overflow: auto;
      }
      .page {
        display: grid;
        gap: 14px;
        max-width: 720px;
        margin: 0 auto;
        padding: 12px 14px 32px;
        box-sizing: border-box;
      }
      section {
        min-width: 0;
        scroll-margin-top: 12px;
      }
      /* the panel's header names the page; the heading stays for screen readers and the focus */
      h2 {
        position: absolute;
        width: 1px;
        height: 1px;
        margin: 0;
        overflow: hidden;
        clip-path: inset(50%);
      }
      .add {
        padding: 14px;
      }
      .waits {
        border-color: var(--fp3d-accent);
      }
      .waits .split > .fp3d-btn {
        margin-inline-end: 6px;
      }
      .more {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }
      .main {
        grid-column: 1 / -1;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        min-height: 60px;
        padding: 8px 20px;
        border: 0;
        border-radius: 20px;
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        font-size: 1.125rem;
        font-weight: 700;
        cursor: pointer;
      }
      .none {
        padding: 4px 6px;
        color: var(--fp3d-muted);
      }
      section > .sub,
      section > .error {
        margin: 8px 6px 0;
      }
      .fields-of {
        display: block;
        height: auto;
      }
      .flash {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
        border-radius: 18px;
      }
      footer {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px;
      }
      footer .fp3d-btn {
        background: none;
        color: var(--fp3d-muted);
        text-decoration: none;
        font-weight: 500;
      }
      footer .fp3d-btn[aria-pressed="true"] {
        color: var(--fp3d-accent);
      }
      @media (min-width: 900px) {
        .page {
          padding-top: 24px;
        }
      }
    `,
  ];
}

defineElement("h3d-extensions", Extensions);
