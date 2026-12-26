// One preview for one or several packs (#724): a line per pack with a tick box, what it is and where it comes from, and
// one button that adds the ticked ones. Nothing is installed before that button is pressed. The Library's Browse tab
// shows it for a set of the pack list, the Extensions page for an install link (#725). Each pack is fetched, checked
// and installed on its own, so one that fails stops no other and can be tried again. The rules are in pack-add.ts.
// A chunk of its own (editor/lazy.ts). Fires "packs-changed" after packs were added, "view-change"
// when this screen takes a new style or language, and "adder-close".

import { css, html, LitElement, nothing, type PropertyValues } from "lit";
import { addPacks, previewPackFromUrl, type AddResult } from "../api.ts";
import { defineElement } from "../define.ts";
import { languageCode, loadLanguage, translate, type I18nKey } from "../i18n.ts";
import { MAX_ADDED, canTick, hasWork, isCurrent, itemCount, itemsOnly, nextStep, parseAddLink, parseOnly, pick, requestOf, sameAs, stillAsked, strayOnly, tick, toAdd, withPreview, type AddRow, type WantedPack } from "../pack-add.ts";
import { packErrorText } from "../pack-error.ts";
import { need } from "../lazy-part.ts";
import { loadPackIndex, type IndexPack } from "../pack-index.ts";
import { renderUse, type Used } from "../pack-use.ts";
import { itemChoices } from "../pack-items.ts";
import { packMeta, previewName, shortCommit, textsLines, warningVars, type PackPreview } from "../pack-updates.ts";
import { packStyle } from "../looks.ts";
import type { FurniturePack } from "../packs.ts";
import { packSwatch, swatchCss } from "../style-swatch.ts";
import { controls, tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { loadItemTicks } from "./editor/lazy.ts";

/** Previews asked for at the same time: each can be many requests to GitHub. */
const AT_ONCE = 2;
/** The button takes a press only when it has stood there for a moment: a tap meant for what was there before adds nothing. */
const ARM_MS = 800;
/** Item names shown per line of "What it changes". */
const NAMES = 12;

export class PackAdder extends LitElement {
  static properties = {
    hass: { attribute: false },
    wanted: { attribute: false },
    link: { attribute: false },
    heading: { attribute: false },
    packs: { attribute: false },
    _rows: { state: true },
    _refused: { state: true },
    _armed: { state: true },
    _done: { state: true },
    _stray: { state: true },
    _used: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  /** The packs to show (a set). */
  declare wanted: WantedPack[] | null;
  /** Or the query of an install link, read here. */
  declare link: string | null;
  /** The title; unset: "Add packs". */
  declare heading: string | null;
  /** The packs that are here, where the page around it can also remove them. */
  declare packs: FurniturePack[] | undefined;
  private declare _rows: AddRow[];
  /** Why the link is refused. */
  private declare _refused: "many" | "bad" | null;
  private declare _armed: boolean;
  /** Something was added or tried: the result is shown. */
  private declare _done: boolean;
  /** Packs the link names items of while none of its packs is that one (#777). */
  private declare _stray: string[];
  /** What "Use it" changed last: "Undo" goes back (#837). */
  declare _used: Used | null;
  /** The items the link names, by pack. */
  private only: ReadonlyMap<string, readonly string[]> = new Map();
  private arming: ReturnType<typeof setTimeout> | null = null;
  /** Counts the sets and links shown: an answer for an earlier one is dropped. */
  private round = 0;
  /** The packs of the pack list: their previews cost no request of GitHub's API. */
  private listed: IndexPack[] = [];
  /** GitHub refused: until the next try nothing more is asked. */
  private limited: string | null = null;

  constructor() {
    super();
    this.wanted = null;
    this.link = null;
    this.heading = null;
    this._rows = [];
    this._refused = null;
    this._armed = false;
    this._done = false;
    this._stray = [];
    this._used = null;
  }

  private shownFor: WantedPack[] | string | null = null;

  protected willUpdate(changed?: PropertyValues): void {
    if (changed?.has("packs")) this.noteRemoved();
    const from = this.link ?? this.wanted;
    if (!this.hass || !from || from === this.shownFor) return;
    this.shownFor = from;
    const packs = typeof from === "string" ? parseAddLink(from) : from.slice(0, MAX_ADDED);
    this.round++;
    this.limited = null;
    this._done = false;
    this._refused = typeof packs === "string" ? packs : null;
    this._stray = [];
    const only = typeof from === "string" ? parseOnly(from) : new Map<string, string[]>(from.flatMap((p) => (p.id && p.only ? [[p.id, p.only]] : [])));
    this.only = only === "bad" ? new Map() : only;
    this._rows = typeof packs === "string" ? [] : packs.map((p) => ({ ...p, state: "waiting", ticked: false }));
    void this.begin();
  }

  /** The packs that were here when this looked last. */
  private had: ReadonlySet<string> | null = null;

  /** An added pack was taken out again further down the page (#857): it is not "Added" any more, and can be again. */
  private noteRemoved(): void {
    const here = new Set((this.packs ?? []).filter((p) => !p.bundled).map((p) => p.id));
    const gone = this._rows.filter((r) => r.state === "added" && r.preview && this.had?.has(r.preview.pack.id) && !here.has(r.preview.pack.id)).map((r) => r.url);
    this.had = here;
    if (!gone.length) return;
    for (const url of gone) this.set(url, (r) => ({ ...r, state: "loading", asked: undefined }));
    this._done = this._rows.some((r) => r.state === "added");
    void this.look(gone);
  }

  protected firstUpdated(): void {
    this.focusTitle();
  }

  connectedCallback(): void {
    super.connectedCallback();
    if (this._rows.length) this.resume();
  }

  /** Back on the page (Home Assistant takes the panel away and brings it back): what was cut off is looked at again. */
  private resume(): void {
    if (this._rows.every((r) => r.state === "waiting")) return void this.begin();
    const cut = this._rows.filter((r) => r.state === "loading" || r.state === "adding").map((r) => r.url);
    for (const url of cut) this.set(url, (r) => ({ ...r, state: "loading", asked: undefined }));
    void this.look(cut);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    // closed: no more previews, and a "Try again" under way adds nothing (#744)
    this.round++;
    this.disarm();
  }

  private focusTitle(): void {
    this.renderRoot?.querySelector?.<HTMLElement>("h3")?.focus();
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private set(url: string, change: (row: AddRow) => AddRow): void {
    this._rows = this._rows.map((r) => (r.url === url ? change(r) : r));
  }

  /** The first previews. For more places than one step shows, the pack list says which packs cost nothing. */
  private async begin(): Promise<void> {
    const round = this.round;
    this.listed = [];
    if (nextStep(this._rows, []).length < this._rows.length) {
      try {
        this.listed = (await loadPackIndex(this.hass!)).packs;
      } catch {
        // no list: all of them in steps
      }
    }
    if (round === this.round) await this.step();
  }

  /** The previews of the next packs that wait (#750). */
  private async step(): Promise<void> {
    this.limited = null;
    const urls = nextStep(this._rows, this.listed);
    for (const url of urls) this.set(url, (r) => ({ ...r, state: "loading" }));
    await this.look(urls);
  }

  /** Fetches the previews of these packs, a few at a time; then the button is armed. */
  private async look(urls: string[]): Promise<void> {
    const round = this.round;
    const waiting = [...urls];
    this.disarm();
    const next = async (): Promise<void> => {
      for (let url = waiting.shift(); url !== undefined; url = waiting.shift()) await this.lookAt(url, round);
    };
    await Promise.all(Array.from({ length: AT_ONCE }, next));
    if (round !== this.round) return;
    this.checkStray();
    this.arm();
  }

  /** The link names items of a pack that is not among its packs (#777): the packs it says nothing about lose their tick. */
  private checkStray(): void {
    const before = this._stray.length;
    this._stray = strayOnly(this._rows, this.only);
    if (this._stray.length && !before) this._rows = this._rows.map((r) => (this.only.has(r.preview!.pack.id) ? r : { ...r, ticked: false }));
  }

  private async lookAt(url: string, round: number): Promise<void> {
    const row = this._rows.find((r) => r.url === url);
    if (!this.hass || !row || round !== this.round) return;
    if (this.limited) return this.set(url, (r) => ({ ...r, state: "failed", error: this.limited! }));
    try {
      const preview = await previewPackFromUrl(this.hass, url, row.id);
      if (round !== this.round) return;
      const twin = this._rows.some((r) => r.url !== url && r.ticked && r.preview?.pack.id === preview.pack.id);
      this.set(url, (r) => {
        const seen = withPreview(r, preview, this.only.get(preview.pack.id));
        return twin ? { ...seen, ticked: false } : seen;
      });
    } catch (err) {
      if (round !== this.round) return;
      const error = packErrorText(this.hass, err);
      if ((err as { code?: string })?.code === "rate_limited") this.limited = error;
      this.set(url, (r) => ({ ...r, state: "failed", ticked: false, error }));
    }
  }

  private disarm(): void {
    if (this.arming !== null) clearTimeout(this.arming);
    this.arming = null;
    this._armed = false;
  }

  private arm(): void {
    this.disarm();
    this.arming = setTimeout(() => {
      this.arming = null;
      this._armed = true;
    }, ARM_MS);
  }

  private busy(): boolean {
    return this._rows.some((r) => r.state === "loading" || r.state === "adding");
  }

  /** Adds the ticked packs, exactly as they are shown. */
  private async add(rows: AddRow[] = toAdd(this._rows)): Promise<void> {
    if (!this.hass || !rows.length) return;
    const hass = this.hass;
    const round = this.round;
    const urls = rows.map((r) => r.url);
    const requests = rows.map(requestOf);
    for (const url of urls) this.set(url, (r) => ({ ...r, state: "adding", asked: { commit: r.preview!.origin.commit, warnings: r.preview!.warnings, items: itemsOnly(r) } }));
    let results: AddResult[];
    try {
      results = await addPacks(hass, requests);
    } catch (err) {
      const error = { code: "", ...(err as object) } as AddResult["error"];
      results = requests.map((r) => ({ pack_id: r.pack_id, ok: false, error }));
    }
    const added = results.filter((r) => r.ok);
    if (round === this.round) {
      urls.forEach((url, i) => {
        const result = results[i];
        this.set(url, (r) => (result?.ok ? { ...r, state: "added", ticked: false } : { ...r, state: "failed", ticked: false, error: packErrorText(hass, result?.error) }));
      });
      this._done = true;
    }
    if (added.some((r) => r.pack?.language && r.pack.language === languageCode(hass.language))) await loadLanguage(hass.language, hass, true);
    if (added.length) this.dispatchEvent(new CustomEvent("packs-changed", { bubbles: true, composed: true }));
    if (round !== this.round) return;
    this.arm();
    // the button went away or lost its press: the title, with the result below it, is what comes next
    void this.updateComplete.then(() => this.focusTitle());
  }

  /** Fetches a failed pack again; one that the editor had asked to add is added when it is still the same. */
  private async again(url: string): Promise<void> {
    const round = this.round;
    this.limited = null;
    this.set(url, (r) => ({ ...r, state: "loading", error: undefined }));
    await this.look([url]);
    const row = this._rows.find((r) => r.url === url);
    if (round !== this.round || !row?.preview || row.state !== "ready" || !canTick(row) || !stillAsked(row, row.preview)) return;
    if (!sameAs(this._rows.filter((r) => r === row || r.state === "added"), row)) await this.add([row]);
  }

  private close(): void {
    this.dispatchEvent(new CustomEvent("adder-close", { bubbles: true, composed: true }));
  }

  protected render() {
    const adding = toAdd(this._rows);
    const n = adding.length;
    const items = itemCount(adding.map(itemsOnly));
    const nothingLeft = !this._rows.some((r) => canTick(r) || r.state === "waiting" || r.state === "loading" || r.state === "adding");
    const more = nextStep(this._rows, this.listed).length;
    return html`<section class="pa" aria-labelledby="pa-title">
      <h3 id="pa-title" tabindex="-1">${this.heading ?? this.t("add_title")}</h3>
      ${this._refused
        ? html`<p class="pa-bad" role="alert">${this._refused === "many" ? this.t("add_link_many", { n: MAX_ADDED }) : this.t("add_link_bad")}</p>`
        : html`<p class="pa-result" role="status">${this._done ? this.result() : nothing}</p>
            ${this._done ? nothing : html`<p class="pa-sub">${this.link ? `${this.t("add_link_from")} ` : ""}${nothingLeft ? nothing : this.t("add_hint")}</p>`}
            <ul class="pa-list" aria-busy=${this.busy() ? "true" : "false"}>
              ${this._rows.map((r, i) => (r.state === "waiting" ? nothing : this.renderRow(r, i)))}
            </ul>
            ${this._stray.map((pack) => html`<p class="pa-bad" role="status">${this.t("add_stray", { pack })}</p>`)}`}
      <div class="pa-actions">
        ${this._refused || nothingLeft
          ? nothing
          : html`<button class="fp3d-btn fp3d-primary" ?disabled=${!n || !this._armed || this.busy()} @click=${() => void this.add()}>
              ${n === 0 ? this.t("add_title") : items === 1 ? this.t("add_item") : items ? this.t("add_items", { n: items }) : n === 1 ? this.t("add_one") : this.t("add_many", { n })}
            </button>`}
        ${more && !this.busy() ? html`<button class="fp3d-btn pa-more" @click=${() => void this.step()}>${this.t("lib_more", { n: more })}</button>` : nothing}
        <button class="fp3d-btn" ?disabled=${this._rows.some((r) => r.state === "adding")} @click=${() => this.close()}>${this.t(this._refused || this._done || nothingLeft ? "close" : "cancel")}</button>
      </div>
    </section>`;
  }

  private result(): string {
    const rows = this._rows.filter((r) => r.state === "added");
    const added = rows.length;
    const items = itemCount(rows.map((r) => r.asked?.items));
    const failed = this._rows.filter((r) => r.state === "failed").length;
    return [items === 1 ? this.t("add_done_item") : items ? this.t("add_done_items", { n: items }) : added === 1 ? this.t("add_done_one") : added ? this.t("add_done_many", { n: added }) : "", failed === 1 ? this.t("add_failed_one") : failed ? this.t("add_failed_many", { n: failed }) : ""].filter(Boolean).join(" ");
  }

  private renderRow(row: AddRow, i: number) {
    const p = row.preview;
    const open = canTick(row);
    const twin = open && !row.ticked ? sameAs(this._rows, row) : undefined;
    return html`<li class="pa-row ${row.state === "added" ? "pa-ok" : ""}">
      <label class="pa-head">
        <input
          type="checkbox"
          .checked=${row.ticked || row.state === "adding" || row.state === "added"}
          ?disabled=${!open}
          aria-describedby="pa-about-${i}"
          @change=${(e: Event) => (this._rows = tick(this._rows, row.url, (e.target as HTMLInputElement).checked))}
        />
        <b>${row.name}</b>
        ${this.renderState(row)}
      </label>
      <div class="pa-about" id="pa-about-${i}">
        ${p ? this.renderAbout(row, p) : html`<span class="pa-sub">${row.url.replace(/^https:\/\/|\/tree\/.*$/g, "")}</span>`}
        ${row.unknown ? html`<span class="pa-bad">${this.t("pi_unknown", { ids: row.unknown.join(", ") })}</span>` : nothing}
        ${twin ? html`<span class="pa-bad">${this.t("add_same")}</span>` : nothing}
        ${row.state === "failed" && row.error ? html`<span class="pa-bad">${row.error}</span>` : nothing}
      </div>
      ${row.state === "failed" ? html`<button class="fp3d-btn pa-again" ?disabled=${this.busy()} aria-label=${`${this.t("pb_retry")}: ${row.name}`} @click=${() => void this.again(row.url)}>${this.t("pb_retry")}</button>` : nothing}
    </li>`;
  }

  private renderState(row: AddRow) {
    const text =
      row.state === "loading" ? this.t("add_loading") : row.state === "adding" ? this.t("add_adding") : row.state === "added" ? `✓ ${this.t("add_added")}` : row.state === "ready" && row.preview!.installed && !hasWork(row) && !row.unknown ? this.t("add_current") : "";
    return text ? html`<span class="pa-state">${text}</span>` : nothing;
  }

  /** What a pack is, where it comes from and what an editor has to know before ticking it. */
  private renderAbout(row: AddRow, p: PackPreview) {
    const lang = this.hass?.language ?? "en";
    const o = p.origin;
    const [key, n] = packMeta(p.pack);
    const meta = this.t(key, { n, release: p.pack.release, licence: p.pack.licence });
    const names = (label: I18nKey, items: PackPreview["changes"]["added"]) =>
      items.length
        ? html`<li>
            ${this.t(label, { n: items.length })}: ${items.slice(0, NAMES).map((item) => previewName(item, lang)).join(", ")}${items.length > NAMES ? " …" : ""}
          </li>`
        : nothing;
    const c = p.changes;
    const here = row.state === "added" || (row.state === "ready" && isCurrent(p));
    const open = row.state === "ready" && !isCurrent(p);
    const choices = open ? itemChoices(p) : [];
    if (choices.length) need(loadItemTicks);
    const added = choices.length || (p.styles && !p.installed) ? [] : c.added;
    return html`<span class="pa-sub">${p.pack.publisher} · ${meta}</span>
      <span class="pa-sub">
        <a href=${o.url} target="_blank" rel="noreferrer noopener">github.com/${o.owner}/${o.repo}</a>
        · ${this.t("pp_commit")} ${shortCommit(o.commit)}${p.official === false && p.listed === false ? html` · <b>${this.t("add_unlisted")}</b>` : nothing}
      </span>
      ${p.installed && open ? html`<span class="pa-sub">${this.t("pp_now")} v${p.installed.release}${p.installed.whole === false ? ` · ${this.t("pi_some", { n: p.installed.items?.length ?? 0, total: p.pack.items })}` : ""}</span>` : nothing}
      ${open ? textsLines(p).map(([key, n]) => html`<span class="pa-sub">${this.t(key, { n })}</span>`) : nothing}
      ${p.styles ? html`<span class="pa-styles">${p.styles.slice(0, NAMES).map((s) => html`<span class="pa-sub">${packSwatch(p.pack, s)}${previewName(s, lang)}${here ? renderUse(this, { kind: "style", id: packStyle(p.pack, s).id }, previewName(s, lang)) : nothing}</span>`)}</span>` : nothing}
      ${here && p.pack.language ? html`<span class="pa-use">${renderUse(this, { kind: "language", id: p.pack.language }, p.pack.name)}</span>` : nothing}
      ${open ? p.warnings.map((w) => html`<span class="pa-bad">${this.t(`pp_warn_${w}` as I18nKey, warningVars(p))}</span>`) : nothing}
      ${choices.length
        ? html`<fp3d-item-ticks fold .hass=${this.hass} .items=${choices} .picks=${row.picks ?? new Set()} @picked=${(e: CustomEvent<{ picks: ReadonlySet<string> }>) => (this._rows = pick(this._rows, row.url, e.detail.picks))}></fp3d-item-ticks>`
        : nothing}
      ${open && (added.length || c.changed.length || c.removed.length)
        ? html`<details>
            <summary class="pa-sub">${this.t("add_what")}</summary>
            <ul class="pa-sub">
              ${names("pp_added", added)} ${names("pp_changed", c.changed)} ${names("pp_removed", c.removed)}
            </ul>
          </details>`
        : nothing}`;
  }

  static styles = [
    tokens,
    controls,
    swatchCss,
    css`
      :host {
        display: block;
      }
      .fp3d-btn {
        font: inherit;
        font-size: 1rem;
        font-weight: 600;
        min-height: 48px;
        padding: 6px 18px;
        color: var(--fp3d-text);
        background: color-mix(in srgb, var(--fp3d-text) 8%, transparent);
        border: 1px solid var(--fp3d-line);
        border-radius: 15px;
        cursor: pointer;
      }
      .fp3d-btn:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .fp3d-primary {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        border-color: transparent;
      }
      h3 {
        margin: 0 0 4px;
        font-size: 1.125rem;
      }
      h3:focus {
        outline: none;
      }
      p {
        margin: 4px 0;
      }
      .pa-list {
        list-style: none;
        margin: 8px 0;
        padding: 0;
      }
      .pa-row {
        margin-bottom: 6px;
        padding: 8px 10px;
        border: 1px solid var(--fp3d-line);
        border-radius: 10px;
      }
      .pa-ok {
        border-color: var(--fp3d-accent);
      }
      .pa-head {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 32px;
        cursor: pointer;
      }
      .pa-head b {
        flex: 1;
        min-width: 0;
        overflow-wrap: anywhere;
      }
      .pa-head input {
        flex: none;
        width: 20px;
        height: 20px;
        margin: 0;
        accent-color: var(--fp3d-accent);
      }
      .pa-state {
        flex: none;
        max-width: 50%;
        font-size: 0.875rem;
        color: var(--fp3d-muted);
      }
      .pa-ok .pa-state {
        color: var(--fp3d-success);
      }
      .pa-about {
        display: flex;
        flex-direction: column;
        gap: 2px;
        margin-inline-start: 30px;
        overflow-wrap: anywhere;
      }
      .pa-sub {
        color: var(--fp3d-muted);
        font-size: 0.875rem;
      }
      .pa-styles {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
        gap: 6px;
        margin: 4px 0;
      }
      .pa-styles > .pa-sub {
        display: grid;
        align-content: start;
        gap: 6px;
      }
      .state {
        color: var(--fp3d-muted);
        font-size: 0.9375rem;
      }
      .go {
        border-color: currentColor;
        color: var(--fp3d-accent);
      }
      .pa-use {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 12px;
        margin-top: 8px;
      }
      .pa-bad {
        color: var(--fp3d-danger, #ff6b6b);
        font-size: 0.9375rem;
      }
      .pa-again {
        margin: 6px 0 0 30px;
      }
      .pa-result {
        font-size: 1rem;
        font-weight: 600;
      }
      .pa-result:empty {
        margin: 0;
      }
      /* in view under a long list: the button is what the person came for */
      .pa-actions {
        position: sticky;
        bottom: 0;
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        padding: 8px 0;
        background: var(--pa-under, var(--fp3d-chrome-solid));
      }
      details ul {
        margin: 2px 0;
        padding-inline-start: 18px;
      }
      summary {
        min-height: 44px;
        padding: 11px 0;
        box-sizing: border-box;
        cursor: pointer;
        padding: 4px 0;
      }
      a {
        color: var(--fp3d-accent);
      }
    `,
  ];
}

defineElement("fp3d-pack-adder", PackAdder);
