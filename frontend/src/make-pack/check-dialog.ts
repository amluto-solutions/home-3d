// "Check my pack" (#787, #792): the ZIP file, the folder or the strings.json of a pack somebody makes; what is wrong with
// the line and the fix, what of a language is still missing, and a button that tries it in this home right away.

import { css, html, nothing, type TemplateResult } from "lit";
import { defineElement } from "../define.ts";
import { chosenLanguage, english, LANGUAGE_PREF, languageCode } from "../i18n-core.ts";
import type { PackStyle } from "../looks.ts";
import { previewName } from "../pack-updates.ts";
import { languageName } from "../settings/language.ts";
import { packSwatch, swatchCss } from "../style-swatch.ts";
import { checkPack, openFiles, type Checked, type FileFault } from "./check-pack.ts";
import { workFiles } from "./language-dialog.ts";
import { cleanStrings, reportOf, type LanguageReport, type Table } from "./language-work.ts";
import { MakeDialog, openMake, remembered, type MakeOptions } from "./make-dialog.ts";
import { languagePackFiles, packJson, type Details } from "./pack-files.ts";
import { PACK_FILE, STRINGS_FILE, STYLES_FILE } from "./pack-rules.ts";

export interface CheckPackOptions extends MakeOptions {
  texts: (language: string, without?: string) => Promise<{ packs: string[]; strings: Table }>;
  /** Puts the files of the pack into this home; false: the person said no to a question. Throws what Home Assistant says. */
  install: (files: Record<string, string>) => Promise<boolean>;
  /** Takes the pack out of this home. */
  remove: (id: string) => Promise<void>;
  /** What went wrong, in words. */
  errorText: (err: unknown) => string;
}

/** How many lines of a list show before "show all". */
const FEW = 5;

export class CheckPackDialog extends MakeDialog<CheckPackOptions> {
  private checked: Checked | null = null;
  private report: LanguageReport | null = null;
  /** What Home 3D's own pack says in this language, when it has one here. */
  private ours: Table = {};
  private keepSame = false;
  private busy = false;
  private trying = false;
  private message: { text: string; ok: boolean } | null = null;

  protected get heading(): string {
    return this.t("mp_check");
  }

  private readonly num = (n: number): string => n.toLocaleString(this.options.lang);

  // -------------------------------------------------------------------------------------------------- reading

  private async choose(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = "";
    if (!files.length) return;
    this.busy = true;
    this.message = null;
    this.trying = false;
    this._tick++;
    try {
      const raw = await openFiles(files);
      const known = remembered().languages ?? {};
      // only a strings.json: the pack it belongs to was started on this device
      const last = Object.values(known).at(-1);
      this.checked = checkPack(raw, () => (last ? (JSON.parse(packJson("language", last)) as Record<string, unknown>) : null));
      this.ours = {};
      const { pack, kind } = this.checked;
      if (kind === "language" && typeof pack?.language === "string") {
        const { packs, strings } = await this.options.texts(pack.language, String(pack.id)).catch(() => ({ packs: [], strings: {} as Table }));
        if (packs.length && packs.every((id) => id.startsWith("amluto."))) this.ours = strings;
      }
      this.judge();
    } catch (err) {
      this.checked = null;
      this.message = { ok: false, text: this.t("mp_unreadable", { error: String((err as Error)?.message ?? err) }) };
    }
    this.busy = false;
    this._tick++;
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>(".mp-result")?.focus();
  }

  private get broken(): Set<string> {
    return new Set(this.checked?.textFaults.map((f) => f.at ?? "") ?? []);
  }

  private judge(): void {
    const c = this.checked;
    this.report = c?.kind === "language" ? reportOf(c.strings, english(), this.broken, this.keepSame) : null;
    if (c && !Object.keys(c.strings).length) this.report = null;
  }

  /** The texts to try and to share. */
  private clean(): Table {
    const c = this.checked!;
    return cleanStrings(c.strings, english(), this.broken, this.keepSame, this.ours);
  }

  private about(): Details & { language: string } {
    const p = this.checked!.pack!;
    const text = (k: string): string => (typeof p[k] === "string" ? (p[k] as string) : "");
    return { id: text("id"), name: text("name"), publisher: text("publisher"), description: text("description"), note: text("release_note"), release: typeof p.release === "number" ? p.release : 1, language: text("language") };
  }

  // -------------------------------------------------------------------------------------------------- doing

  private async try(): Promise<void> {
    const c = this.checked!;
    const files: Record<string, string> = c.kind === "language" ? { [PACK_FILE]: c.files[PACK_FILE]!, [STRINGS_FILE]: JSON.stringify(this.clean()) } : { [PACK_FILE]: c.files[PACK_FILE]!, [STYLES_FILE]: c.files[STYLES_FILE]! };
    this.busy = true;
    this._tick++;
    try {
      if (await this.options.install(files)) {
        this.trying = true;
        this.message = { ok: true, text: this.t(c.kind === "style" ? "mp_trying_style" : "mp_trying") };
      }
    } catch (err) {
      this.message = { ok: false, text: this.options.errorText(err) };
    }
    this.busy = false;
    this._tick++;
  }

  private async stop(): Promise<void> {
    try {
      await this.options.remove(String(this.checked!.pack!.id));
      this.trying = false;
      this.message = { ok: true, text: this.t("mp_stopped") };
    } catch (err) {
      this.message = { ok: false, text: this.options.errorText(err) };
    }
    this._tick++;
  }

  /** This device shows Home 3D in the pack's language: its texts are read when the page loads. */
  private showHere(): void {
    try {
      localStorage.setItem(LANGUAGE_PREF, this.about().language);
    } catch {
      return;
    }
    location.reload();
  }

  private async share(): Promise<void> {
    const d = this.about();
    const strings = this.clean();
    const covers = Object.keys(this.ours).length ? null : this.report!.percent;
    await this.saveZip(`${d.id}.zip`, languagePackFiles(d, strings, languageName(d.language), covers));
  }

  private async goOn(): Promise<void> {
    const d = this.about();
    // what is wrong stays in, so that it can be changed; an empty text is one nobody has translated
    const strings = Object.fromEntries(Object.entries(this.checked!.strings).filter(([, v]) => v));
    const now = { ...this.ours, ...strings };
    await this.saveZip(`${d.id}-work.zip`, workFiles(d, now, this.options.t, this.options.lang));
    this._made = null;
    this.message = { ok: true, text: this.t("mp_made", { file: `${d.id}-work.zip` }) };
  }

  // -------------------------------------------------------------------------------------------------- drawing

  protected fieldName(field: string): string {
    return field;
  }

  private faultLine(f: FileFault): TemplateResult {
    return html`<li><b>${[f.file, f.line ? this.t("mp_line", { n: f.line }) : "", f.at && f.at !== f.vars?.field ? f.at : ""].filter(Boolean).join(", ")}</b> ${this.faultText(f)}</li>`;
  }

  /** A list that starts short. */
  private list(items: readonly TemplateResult[]): TemplateResult {
    return html`<ul class="mp-list">${items.slice(0, FEW)}</ul>${items.length > FEW ? html`<details><summary>${this.t("mp_show_rest", { n: this.num(items.length - FEW) })}</summary><ul class="mp-list">${items.slice(FEW, 500)}</ul></details>` : nothing}`;
  }

  private keyList(keys: readonly string[], show: (k: string) => unknown = (k) => (k in english() ? `“${english()[k]}”` : nothing)): TemplateResult {
    return this.list(keys.map((k) => html`<li><code>${k}</code> ${show(k)}</li>`));
  }

  // "they are the same in my language" is asked only of the last ones: ticked too early, the English would count as done
  private renderLanguage(r: LanguageReport, c: Checked): TemplateResult {
    const { strings } = c;
    const fixes = Object.keys(this.ours).length > 0;
    const holes = (names: string[]): string => names.map((n) => `{${n}}`).join(" ");
    return html`
      <div>
        <p class="mp-ok">${this.t("mp_coverage", { p: r.percent, n: this.num(r.done), m: this.num(r.total) })}</p>
        <progress max=${r.total} value=${r.done} aria-label=${this.t("mp_coverage", { p: r.percent, n: r.done, m: r.total })}></progress>
      </div>
      ${fixes ? html`<p>${this.t("mp_fix_pack", { n: this.num(Object.keys(this.clean()).length) })}</p>` : nothing}
      ${r.same.length
        ? html`<section>
            <p>${this.t("mp_still_english", { n: this.num(r.same.length) })}</p>
            ${r.same.length * 5 < r.total || this.keepSame ? html`<label class="mp-check"><input type="checkbox" .checked=${this.keepSame} @change=${(e: Event) => ((this.keepSame = (e.target as HTMLInputElement).checked), this.judge(), this._tick++)} />${this.t("mp_keep_same")}</label>` : nothing}
            <details><summary>${this.t("mp_show_them")}</summary>${this.keyList(r.same)}</details>
          </section>`
        : nothing}
      ${r.placeholders.length
        ? html`<section>
            <p class="mp-fault">${this.t("mp_placeholders", { n: this.num(r.placeholders.length) })}</p>
            ${this.list(
              r.placeholders.map(
                (f) => html`<li><code>${f.key}</code> “${strings[f.key]}” ${f.missing.length ? this.t("mp_page_missing", { list: holes(f.missing) }) : nothing} ${f.extra.length ? this.t("mp_page_extra", { list: holes(f.extra) }) : nothing}</li>`,
              ),
            )}
          </section>`
        : nothing}
      ${r.long.length ? html`<section><p>${this.t("mp_long", { n: this.num(r.long.length) })}</p><details><summary>${this.t("mp_show_them")}</summary>${this.keyList(r.long, (k) => `“${strings[k]}”`)}</details></section>` : nothing}
      ${r.protected.length ? html`<section><p>${this.t("mp_unused_ours", { n: this.num(r.protected.length) })}</p><details><summary>${this.t("mp_show_them")}</summary>${this.keyList(r.protected)}</details></section>` : nothing}
      ${r.unknown.length ? html`<section><p>${this.t("mp_unused_unknown", { n: this.num(r.unknown.length) })}</p><details><summary>${this.t("mp_show_them")}</summary>${this.keyList(r.unknown)}</details></section>` : nothing}
    `;
  }

  private renderResult(c: Checked): TemplateResult {
    const p = c.pack ? this.about() : null;
    const works = !c.faults.length;
    const language = c.kind === "language" && !!this.report;
    const nothingYet = language && works && !Object.keys(this.clean()).length;
    const shown = languageCode(chosenLanguage() ?? this.options.lang) === p?.language;
    return html`<section class="mp-card mp-result" tabindex="-1" aria-label=${this.t("mp_check")}>
      ${p?.name ? html`<h3>${p.name} <span class="mp-soft">${p.id} · v${p.release}</span></h3>` : nothing}
      ${c.packs > 1 ? html`<p>${this.t("mp_more_packs", { n: c.packs })}</p>` : nothing}
      ${c.kind === "furniture" ? html`<p>${this.t("mp_furniture")}</p>` : nothing}
      ${c.faults.length ? html`<div role="alert"><p class="mp-fault mp-ok">${this.t("mp_faults")}</p>${this.list(c.faults.map((f) => this.faultLine(f)))}</div>` : c.kind === "furniture" ? nothing : html`<p class="mp-ok" role="status">${this.t(c.textFaults.length || this.report?.placeholders.length ? "mp_works_partly" : "mp_works")}</p>`}
      ${c.twice.length ? html`<p>${this.t("mp_twice", { list: c.twice.slice(0, 8).join(", ") })}</p>` : nothing}
      ${c.kind === "style" && c.styles.length && works ? html`<div class="mp-swatches">${c.styles.map((s) => html`<span>${packSwatch({ id: p!.id, name: p!.name }, s as unknown as PackStyle)}${previewName(s as never, this.options.lang)}</span>`)}</div>` : nothing}
      ${c.textFaults.length ? html`<div><p class="mp-fault">${this.t("mp_left_out", { n: this.num(c.textFaults.length) })}</p>${this.list(c.textFaults.map((f) => this.faultLine(f)))}</div>` : nothing}
      ${language ? this.renderLanguage(this.report!, c) : nothing}
      ${nothingYet ? html`<p>${this.t("mp_nothing_yet")}</p>` : nothing}
      ${this.message ? html`<p class=${this.message.ok ? "mp-ok" : "mp-fault"} role="status">${this.message.text}</p>` : nothing}
      ${works && (c.kind === "style" || c.kind === "language")
        ? html`<div class="mp-actions">
            ${this.trying
              ? html`${language && !shown ? html`<button type="button" class="fp3d-btn fp3d-primary" @click=${() => this.showHere()}>${this.t("mp_show_here")}</button>` : nothing}
                  <button type="button" class="fp3d-btn" @click=${() => this.stop()}>${this.t("mp_stop")}</button>`
              : html`<button type="button" class="fp3d-btn fp3d-primary" ?disabled=${this.busy || nothingYet} @click=${() => this.try()}>${this.t("mp_try")}</button>`}
            ${language
              ? html`<button type="button" class="fp3d-btn" ?disabled=${nothingYet} @click=${() => this.share()}>${this.t("mp_share_file")}</button>
                  <button type="button" class="fp3d-btn" @click=${() => this.goOn()}>${this.t("mp_go_on")}</button>`
              : nothing}
          </div>`
        : nothing}
    </section>`;
  }

  protected body() {
    if (this._made) return html`${this.renderNext(this.checked?.kind === "style" ? "style" : "language", this.shareSteps(this.about().id))}<div class="mp-actions"><button type="button" class="fp3d-btn" @click=${() => (this._made = null)}>${this.t("mp_back")}</button></div>`;
    return html`<p>${this.t("mp_check_intro")}</p>
      <div class="mp-actions">
        <label class="fp3d-btn ${this.checked ? "" : "fp3d-primary"} mp-file">${this.t("mp_choose_files")}<input type="file" multiple accept=".zip,.json,application/json,application/zip" ?disabled=${this.busy} @change=${(e: Event) => this.choose(e)} /></label>
        <label class="fp3d-btn mp-file">${this.t("mp_choose_folder")}<input type="file" webkitdirectory multiple ?disabled=${this.busy} @change=${(e: Event) => this.choose(e)} /></label>
      </div>
      ${this.checked ? this.renderResult(this.checked) : this.message ? html`<p class="mp-fault" role="alert">${this.message.text}</p>` : nothing}`;
  }

  static styles = [
    ...MakeDialog.css,
    swatchCss,
    css`
      .mp-file {
        position: relative;
      }
      .mp-file input {
        position: absolute;
        inset: 0;
        opacity: 0;
        width: 100%;
        cursor: pointer;
        font-size: 0;
      }
      .mp-file:focus-within {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
      .mp-list {
        margin: 6px 0 0;
        padding-inline-start: 18px;
        display: grid;
        gap: 6px;
        overflow-wrap: anywhere;
      }
      .mp-result progress {
        width: 100%;
        height: 10px;
        appearance: none;
        border: 0;
        border-radius: 5px;
        overflow: hidden;
        background: color-mix(in srgb, currentColor 22%, transparent);
      }
      .mp-result progress::-webkit-progress-bar {
        background: none;
      }
      .mp-result progress::-webkit-progress-value {
        background: var(--fp3d-primary);
      }
      .mp-result progress::-moz-progress-bar {
        background: var(--fp3d-primary);
      }
      .mp-check {
        display: flex;
        gap: 8px;
        align-items: center;
        min-height: 40px;
      }
      .mp-check input {
        width: 20px;
        height: 20px;
        accent-color: var(--fp3d-primary);
      }
      summary {
        cursor: pointer;
        padding: 6px 0;
        color: var(--fp3d-accent);
      }
      .mp-swatches {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
        gap: 10px;
      }
      .mp-swatches span:not(.sw) {
        display: grid;
        gap: 4px;
      }
    `,
  ];
}

defineElement("fp3d-check-pack-dialog", CheckPackDialog);

export const openCheckPack = (options: CheckPackOptions): void => openMake("fp3d-check-pack-dialog", options);
