// A pack from a file, a folder or a GitHub address, and what it would change before it comes in (#25, #189). On the
// Extensions page (#818) it stands under "From a file or a link"; with `review` it shows that one address at once ("See
// what changes" of an update). A chunk of its own (editor/lazy.ts). Fires "packs-changed" after packs came in, and
// "review-close" when an update that was looked at is put away.

import { css, html, LitElement, nothing } from "lit";
import { importPack, importPackFolder, installPackFromUrl, previewPackFromUrl, type ImportedPack } from "../api.ts";
import { askConfirm } from "../ask.ts";
import { defineElement } from "../define.ts";
import { languageCode, loadLanguage, translate, type I18nKey } from "../i18n.ts";
import { need } from "../lazy-part.ts";
import { packErrorText } from "../pack-error.ts";
import { planPackFolders } from "../pack-folder.ts";
import { firstPicks, itemChoices, pickedItems } from "../pack-items.ts";
import { kindOfPack } from "../pack-kinds.ts";
import { askingFirst, changesNothing, confirmText, placeholderVars, previewName, shortCommit, textsLines, warningVars, type ConfirmCode, type PackPreview } from "../pack-updates.ts";
import { packSwatch, swatchCss } from "../style-swatch.ts";
import { controls, tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { loadItemTicks } from "./editor/lazy.ts";
import { extCss } from "./ext-css.ts";
import { extIcon } from "./ext-icons.ts";

/** Item names shown per line of what changes. */
const NAMES = 12;

export class PackImport extends LitElement {
  static properties = {
    hass: { attribute: false },
    review: { attribute: false },
    _msg: { state: true },
    _url: { state: true },
    _busy: { state: true },
    _preview: { state: true },
    _picks: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  /** The address of an update to look at; unset: the ways to bring in a pack. */
  declare review: string | null | undefined;
  private declare _msg: { ok: boolean; text: string } | null;
  /** The GitHub address typed in, and whether Home Assistant is fetching it (#25). */
  private declare _url: string;
  private declare _busy: boolean;
  /** What installing or updating a pack would change (#189), shown for the editor to confirm; nothing is installed yet. */
  private declare _preview: PackPreview | null;
  /** The items ticked in it (#777). */
  private declare _picks: ReadonlySet<string>;
  private reviewed: string | null = null;

  constructor() {
    super();
    this._msg = null;
    this._url = "";
    this._busy = false;
    this._preview = null;
    this._picks = new Set();
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  protected updated(): void {
    if (!this.review || this.review === this.reviewed || !this.hass) return;
    this.reviewed = this.review;
    void this.look(this.review);
  }

  /** The question for an import the backend asks about first (an older release, a pinned pack). */
  private askConfirm = (code: ConfirmCode, message: string): Promise<boolean> => askConfirm(confirmText((k, v) => this.t(k, v), this.hass?.locale?.language ?? this.hass?.language, code, message), { ok: this.t("ask_ok"), cancel: this.t("cancel") });

  /** What an import says: a language pack names its language and texts, a style pack its styles, a furniture pack its items. */
  private importedText(res: ImportedPack): string {
    if (res.kind === "language") {
      const done = this.t("lang_pack_imported", { name: res.name, language: res.language ?? "?", n: res.texts ?? 0 });
      return res.placeholders?.length ? `${done} · ${this.t("pp_warn_placeholders", placeholderVars(res.placeholders))}` : done;
    }
    if (res.kind === "style") return this.t("looks_imported", { name: res.name, n: res.styles ?? 0 });
    return this.t("pack_imported", { name: res.name, publisher: res.publisher, n: res.items });
  }

  /** A language pack of the language shown came: the page loads its texts again before it draws anew. */
  private async languageChanged(language: string | undefined): Promise<void> {
    if (this.hass && language && language === languageCode(this.hass.language)) await loadLanguage(this.hass.language, this.hass, true);
  }

  private changed(): void {
    this.dispatchEvent(new CustomEvent("packs-changed", { bubbles: true, composed: true }));
  }

  /** The pack at a GitHub address: Home Assistant fetches and checks it, the browser only sends the address (#25). */
  private async submit(e: Event): Promise<void> {
    e.preventDefault();
    const url = this._url.trim();
    if (url) await this.look(url);
  }

  /** Fetches what installing (or updating to) the pack at an address would change and shows it, or, on a backend that has
   *  no preview, installs as before. */
  private async look(url: string): Promise<void> {
    if (!this.hass || this._busy) return;
    this._busy = true;
    this._msg = null;
    this._preview = null;
    try {
      this._preview = await previewPackFromUrl(this.hass, url);
      this._picks = firstPicks(this._preview);
    } catch (err) {
      if ((err as { code?: string })?.code === "unknown_command") {
        this._busy = false;
        await this.install(url);
      } else this._msg = { ok: false, text: packErrorText(this.hass, err) };
    } finally {
      this._busy = false;
    }
    if (!this._preview) return;
    await this.updateComplete;
    this.renderRoot?.querySelector<HTMLElement>(".preview")?.focus();
  }

  /** Installs what the preview shows, insisting on the commit it showed (#189). */
  private async install(url: string, commit?: string): Promise<void> {
    if (!this.hass) return;
    this._busy = true;
    try {
      const hass = this.hass;
      const items = this._preview ? pickedItems(this._preview, this._picks) : undefined;
      const res = await askingFirst((confirm) => installPackFromUrl(hass, url, confirm, commit, undefined, items), this.askConfirm);
      if (!res) return;
      this._preview = null;
      this._url = "";
      this._msg = { ok: true, text: this.importedText(res) };
      await this.languageChanged(res.language);
      this.changed();
    } catch (err) {
      this._preview = null;
      this._msg = { ok: false, text: packErrorText(this.hass, err) };
    } finally {
      this._busy = false;
    }
  }

  /** Imports one or several pack files at once. */
  private async importFiles(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = "";
    await this.importAll(files.map((file) => ({ label: file.name, run: async (hass, confirm) => importPack(hass, await file.text(), confirm) })));
  }

  /** Imports the packs in a picked folder: the folder itself, or a repository with a folder per pack. */
  private async importFolder(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const picked = [...(input.files ?? [])];
    input.value = "";
    if (!picked.length) return;
    const byPath = new Map(picked.map((f) => [f.webkitRelativePath || f.name, f]));
    const plans = planPackFolders([...byPath.keys()]);
    if (!plans.length) {
      this._msg = { ok: false, text: this.t("pack_error_no_pack") };
      return;
    }
    await this.importAll(
      plans.map((plan) => ({
        label: plan.root || picked[0]!.webkitRelativePath.split("/")[0] || "pack",
        refused: plan.refused.length ? this.t("pack_error_not_data", { detail: plan.refused.join(", ") }) : undefined,
        run: async (hass, confirm) => {
          const files: Record<string, string> = {};
          for (const [rel, path] of plan.files) files[rel] = await byPath.get(path)!.text();
          return importPackFolder(hass, files, confirm);
        },
      })),
    );
  }

  /** One pack after another; one that is refused stops no other. */
  private async importAll(jobs: { label: string; refused?: string; run: (hass: HomeAssistant, confirm: boolean) => Promise<ImportedPack> }[]): Promise<void> {
    const hass = this.hass;
    if (!jobs.length || !hass) return;
    const done: string[] = [];
    const failed: string[] = [];
    for (const job of jobs) {
      if (job.refused) {
        failed.push(`${job.label}: ${job.refused}`);
        continue;
      }
      try {
        const res = await askingFirst((confirm) => job.run(hass, confirm), this.askConfirm);
        if (!res) continue;
        done.push(this.importedText(res));
        await this.languageChanged(res.language);
      } catch (err) {
        failed.push(`${job.label}: ${packErrorText(hass, err)}`);
      }
    }
    if (done.length) this.changed();
    const summary = jobs.length > 1 ? [this.t("packs_imported_n", { n: done.length, total: jobs.length })] : [];
    this._msg = { ok: failed.length === 0, text: [...summary, ...done, ...failed].join(" · ") };
  }

  private close(): void {
    this._preview = null;
    if (this.review) this.dispatchEvent(new CustomEvent("review-close", { bubbles: true, composed: true }));
    else void this.updateComplete?.then(() => this.renderRoot?.querySelector<HTMLElement>("input[type=url]")?.focus());
  }

  protected render() {
    return html`${this.review ? nothing : this.renderWays()}
      ${this._busy && !this._preview ? html`<p class="sub" role="status">${this.t(this.review ? "upd_checking" : "pack_installing")}</p>` : nothing} ${this.renderPreview()}
      ${this._msg ? html`<p class=${this._msg.ok ? "notice" : "error"} role=${this._msg.ok ? "status" : "alert"}>${this._msg.text}</p>` : nothing}`;
  }

  private renderWays() {
    // the label of a hidden file field is no button for the keyboard: a button opens the field
    const file = (icon: "file" | "folder", key: I18nKey, input: unknown) =>
      html`<button class="row" @click=${(e: Event) => ((e.currentTarget as HTMLElement).nextElementSibling as HTMLInputElement).click()}>
          <span class="pic">${extIcon(icon)}</span><span class="name">${this.t(key)}</span></button
        >${input}`;
    return html`<div class="rows">
        ${file("file", "pack_import", html`<input type="file" accept=".fp3dpack,.json,application/json" multiple hidden @change=${(e: Event) => this.importFiles(e)} />`)}
        ${file("folder", "pack_import_folder", html`<input type="file" webkitdirectory multiple hidden @change=${(e: Event) => this.importFolder(e)} />`)}
      </div>
      <form @submit=${(e: Event) => this.submit(e)}>
        <input
          type="url"
          inputmode="url"
          .value=${this._url}
          placeholder="https://github.com/…"
          aria-label=${this.t("pack_install_url")}
          ?disabled=${this._busy}
          @input=${(e: Event) => (this._url = (e.target as HTMLInputElement).value)}
        />
        <button class="fp3d-btn" type="submit" ?disabled=${this._busy || !this._url.trim()}>${this.t("pack_install_url")}</button>
      </form>`;
  }

  /** What an install or update changes: where it comes from (the commit is the pin), the release and the items. */
  private renderPreview() {
    const p = this._preview;
    if (!p) return nothing;
    const lang = this.hass?.language ?? "en";
    const update = p.installed !== null;
    const c = p.changes;
    const kind = kindOfPack(p.pack);
    const nothingNew = kind === "language" ? "pp_nothing_texts" : kind === "style" ? "pp_nothing_styles" : "pp_nothing";
    const unchanged = kind === "language" ? "pp_unchanged_texts" : kind === "style" ? "pp_unchanged_styles" : "pp_unchanged";
    const choices = itemChoices(p);
    if (choices.length) need(loadItemTicks);
    const list = (label: I18nKey, items: PackPreview["changes"]["added"]) =>
      items.length
        ? html`<li><b>${this.t(label, { n: items.length })}</b>: ${items.slice(0, NAMES).map((i) => previewName(i, lang)).join(", ")}${items.length > NAMES ? " …" : ""}</li>`
        : nothing;
    return html`<div class="preview" role="group" tabindex="-1" aria-label=${this.t("pp_title")}>
      <b>${update ? this.t("pp_update", { name: p.pack.name, from: p.installed!.release, to: p.pack.release }) : this.t("pp_install", { name: p.pack.name, release: p.pack.release })}</b>
      ${p.pack.note ? html`<p>${p.pack.note}</p>` : nothing}
      ${p.styles ? html`<div class="swatches">${p.styles.map((s) => html`<span>${packSwatch(p.pack, s)}${previewName(s, lang)}</span>`)}</div>` : nothing}
      ${p.warnings.map((w) => html`<p class="error">${this.t(`pp_warn_${w}` as I18nKey, warningVars(p))}</p>`)}
      ${changesNothing(p)
        ? html`<p>${update ? this.t(nothingNew) : this.t("pp_empty")}</p>`
        : html`<ul>
            ${list("pp_added", choices.length || (p.styles && !update) ? [] : c.added)} ${list("pp_changed", c.changed)} ${list("pp_removed", c.removed)}
          </ul>`}
      ${choices.length
        ? html`<h3d-item-ticks fold .hass=${this.hass} .items=${choices} .picks=${this._picks} ?disabled=${this._busy} @picked=${(e: CustomEvent<{ picks: ReadonlySet<string> }>) => (this._picks = e.detail.picks)}></h3d-item-ticks>`
        : nothing}
      <div class="facts sub">
        ${changesNothing(p) || !c.unchanged ? nothing : html`<span>${this.t(unchanged, { n: c.unchanged })}</span>`}
        ${update && kind === "furniture" && (c.changed.length || c.removed.length) ? html`<span>${this.t("pp_placed_hint")}</span>` : nothing}
        ${textsLines(p).map(([key, n]) => html`<span>${this.t(key, { n })}</span>`)}
        <span
          >${kind === "language" ? this.t("lang_pack_texts", { language: p.pack.language ?? "?", n: p.pack.texts ?? 0, publisher: p.pack.publisher }) : kind === "style" ? this.t("looks_by", { n: p.pack.styles ?? 0, publisher: p.pack.publisher }) : this.t("pack_by", { publisher: p.pack.publisher, n: p.pack.items })}
          · ${this.t("pack_licence", { licence: p.pack.licence })}</span
        >
        <span
          >${this.t("pp_from")}
          <a href=${p.origin.url} target="_blank" rel="noreferrer noopener">${p.origin.owner}/${p.origin.repo}${p.origin.folder ? `/${p.origin.folder}` : ""} @ ${p.origin.ref}</a>
          · ${this.t("pp_commit")} <code>${shortCommit(p.origin.commit)}</code>${p.installed?.commit ? html` (${this.t("pp_now")} <code>${shortCommit(p.installed.commit)}</code>)` : nothing}</span
        >
      </div>
      <div class="acts">
        <button class="fp3d-btn fp3d-primary" ?disabled=${this._busy || (!update && choices.length > 0 && !this._picks.size)} @click=${() => void this.install(p.origin.url, p.origin.commit)}>
          ${update ? this.t("pp_do_update") : this.t("pp_do_install")}
        </button>
        <button class="fp3d-btn" ?disabled=${this._busy} @click=${() => this.close()}>${this.t("cancel")}</button>
      </div>
    </div>`;
  }

  static styles = [
    tokens,
    controls,
    swatchCss,
    extCss,
    css`
      :host {
        display: grid;
        gap: 12px;
      }
      .rows {
        margin: 0 -12px;
      }
      form {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      form input {
        flex: 1 1 14rem;
        width: auto;
      }
      .preview {
        display: grid;
        gap: 10px;
        padding: 14px;
        border: 1px solid var(--fp3d-line);
        border-radius: 16px;
        background: var(--fp3d-chrome-solid);
        overflow-wrap: anywhere;
      }
      .preview:focus {
        outline: none;
      }
      .preview ul {
        margin: 0;
        padding-inline-start: 18px;
      }
      code {
        font-family: ui-monospace, monospace;
      }
      a {
        color: var(--fp3d-accent);
      }
    `,
  ];
}

defineElement("h3d-pack-import", PackImport);
