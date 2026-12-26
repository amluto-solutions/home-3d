// "Start a language pack" (#787): choose a language, also one that Home 3D does not know yet, and get a folder with every
// text, a page to translate them on, and what a pack that is there already says.

import { css, html, nothing } from "lit";
import { defineElement } from "../define.ts";
import { english } from "../i18n-core.ts";
import { languageName } from "../settings/language.ts";
import { hasWords, languageCodes, openKeys, reportOf, workFile, type Table } from "./language-work.ts";
import { MakeDialog, openMake, remember, remembered, type MakeOptions } from "./make-dialog.ts";
import { editorSettings, languagePackFiles, type Details } from "./pack-files.ts";
import { packsSite } from "../pack-kinds.ts";
import { packFaults, usualCode, type Fault } from "./pack-rules.ts";
import { translatePage } from "./translate-page.ts";

export interface LanguagePackOptions extends MakeOptions {
  /** What the packs in Home Assistant say in a language (without the pack of an id). */
  texts: (language: string, without?: string) => Promise<{ packs: string[]; strings: Table }>;
  /** Opens "Check my pack". */
  check: () => void;
}

/** The files of a language pack to work on: the pack, the page to translate on and the settings for an editor. */
export function workFiles(d: Details & { language: string }, now: Table, t: MakeOptions["t"], shown: string): Record<string, string> {
  const en = english();
  const strings = workFile(en, now);
  const name = languageName(d.language);
  return {
    ...languagePackFiles(d, strings, name, reportOf(strings, en).percent),
    "translate.html": translatePage({ id: d.id, language: d.language, name, english: en, now, t, shown }),
    ...editorSettings(),
  };
}

const OTHER = "other";

export class LanguagePackDialog extends MakeDialog<LanguagePackOptions> {
  private choice = "";
  private typed = "";
  private now: Table | null = null;
  private error = "";
  private codes: string[] = [];
  private names: ((code: string) => string) | null = null;

  protected get heading(): string {
    return this.t("mp_start_language");
  }

  connectedCallback(): void {
    super.connectedCallback();
    let names: Intl.DisplayNames | null = null;
    try {
      names = new Intl.DisplayNames([this.options.lang], { type: "language" });
    } catch {
      // the browser does not know the page's language: the languages' own names do
    }
    this.names = (code) => names?.of(code) ?? languageName(code);
    this.codes = languageCodes(this.names);
    this.setDetails({ publisher: remembered().by ?? "" }, "language");
  }

  private get code(): string {
    return this.choice === OTHER ? this.typed.trim().toLowerCase() : this.choice;
  }

  private codeFault(): Fault | null {
    const code = this.code;
    if (!code) return { code: "invalid_content", text: "mp_pick_language", at: "language" };
    if (/^en\b/.test(code)) return { code: "invalid_content", text: "mp_lang_english", at: "language" };
    const fault = packFaults({ format: "home3d-pack", language: code, kind: "language" }).find((f) => f.at === "language");
    if (fault) return fault;
    const usual = usualCode(code);
    return usual ? { code: "invalid_content", text: "mp_lang_usual", at: "language", vars: { code: usual } } : null;
  }

  /** The label of a language in the list: in the page's language, and its own name. */
  private label(code: string): string {
    const [here, own] = [this.names!(code), languageName(code)];
    return here.toLowerCase() === own.toLowerCase() ? here : `${here} – ${own}`;
  }

  private async pick(): Promise<void> {
    const code = this.code;
    this.now = null;
    this.error = "";
    this._tick++;
    if (this.codeFault()) return;
    const had = remembered().languages?.[code];
    if (had) {
      const { styles: _none, ...details } = had;
      this.details = { ...details, release: had.release };
      this.idFollows = false;
    } else {
      this.idFollows = true;
      this.setDetails({ name: languageName(code), language: code, release: 1, note: "" }, "language");
      // the name of a language can have no Latin letters: the code makes the id
      this.details.id = `${this.details.id.split(".")[0]}.lang-${code}`;
    }
    try {
      const { strings } = await this.options.texts(code);
      if (code !== this.code) return;
      this.now = strings;
    } catch (err) {
      this.error = String((err as Error)?.message ?? err);
    }
    this._tick++;
  }

  protected setDetails(patch: Partial<Details>, kind: "style" | "language"): void {
    super.setDetails(patch, kind);
    if (this.idFollows && this.code) this.details.id = `${this.details.id.split(".")[0]}.lang-${this.code}`;
  }

  private async download(): Promise<void> {
    if (!this.ready(!this.codeFault() && !this.detailFaults().length && !!this.now)) return;
    const d = { ...this.details, id: this.details.id.trim(), language: this.code };
    remember({ by: d.publisher.trim(), languages: { ...remembered().languages, [d.language]: d } });
    await this.saveZip(`${d.id}.zip`, workFiles(d, this.now!, this.options.t, this.options.lang));
  }

  private renderHere() {
    if (this.error) return html`<p class="mp-fault" role="alert">${this.t("mp_texts_failed", { error: this.error })}</p>`;
    if (!this.now) return html`<p class="mp-soft" role="status">…</p>`;
    const en = english();
    const all = openKeys(en).filter((k) => hasWords(en[k]!));
    const n = all.filter((k) => this.now![k] && this.now![k] !== en[k]).length;
    const num = (v: number): string => v.toLocaleString(this.options.lang);
    return n
      ? html`<p role="status">${this.t("mp_lang_here", { n: num(n), m: num(all.length) })}</p>`
      : html`<p role="status">
          ${this.t("mp_lang_new", { m: num(all.length) })} ${this.t("mp_lang_site")}
          <a href=${packsSite("language")} target="_blank" rel="noopener noreferrer">${packsSite("language").slice(8)}</a>
        </p>`;
  }

  protected body() {
    if (this._made) {
      return html`${this.renderNext("language", [this.t("mp_step_translate"), this.t("mp_step_save"), this.t("mp_step_check")])}
        <div class="mp-actions">
          <button type="button" class="fp3d-btn" @click=${() => (this._made = null)}>${this.t("mp_back")}</button>
          <button type="button" class="fp3d-btn" @click=${() => this.options.check()}>${this.t("mp_check")}</button>
        </div>`;
    }
    const fault = this.codeFault();
    const showFault = fault && (this._tried || (this.choice === OTHER && this.typed.trim().length > 1));
    return html`<p>${this.t("mp_lang_intro")}</p>
      <div class="mp-two">
        <section class="mp-card">
          <div class="mp-field">
            <label for="mp-lang">${this.t("mp_lang_which")}</label>
            <select
              id="mp-lang"
              aria-invalid=${String(!!showFault && this.choice !== OTHER)}
              aria-describedby=${showFault ? "mp-lang-f" : nothing}
              @change=${(e: Event) => {
                this.choice = (e.target as HTMLSelectElement).value;
                void this.pick();
              }}
            >
              <option value="" ?selected=${!this.choice}>–</option>
              ${this.codes.map((c) => html`<option value=${c} ?selected=${c === this.choice}>${this.label(c)}</option>`)}
              <option value=${OTHER} ?selected=${this.choice === OTHER}>${this.t("mp_lang_other")}</option>
            </select>
          </div>
          ${this.choice === OTHER
            ? html`<div class="mp-field">
                <label for="mp-code">${this.t("mp_lang_code")}</label>
                <input id="mp-code" class="mp-code mp-short" maxlength="8" autocapitalize="off" spellcheck="false" .value=${this.typed} aria-invalid=${String(!!showFault)} aria-describedby="mp-code-h${showFault ? " mp-lang-f" : ""}" @input=${(e: Event) => {
                  this.typed = (e.target as HTMLInputElement).value;
                  void this.pick();
                }} />
                <p class="mp-soft" id="mp-code-h">${this.t("mp_lang_code_hint")}</p>
              </div>`
            : nothing}
          ${showFault ? html`<p class="mp-fault" id="mp-lang-f">${this.t(fault.text, fault.vars)}</p>` : nothing} ${fault ? nothing : this.renderHere()}
        </section>
        ${this.renderDetails("language")}
      </div>
      <div class="mp-actions mp-foot">
        <button type="button" class="fp3d-btn fp3d-primary" ?disabled=${!fault && !this.now && !this.error} @click=${() => this.download()}>${this.t("mp_download")}</button>
        ${this._tried && (fault || this.detailFaults().length) ? html`<p class="mp-fault" role="alert">${this.t("mp_fix_first")}</p>` : nothing}
      </div>`;
  }

  static styles = [
    ...MakeDialog.css,
    css`
      .mp-short {
        max-width: 160px;
      }
    `,
  ];
}

defineElement("fp3d-language-pack-dialog", LanguagePackDialog);

export const openLanguagePack = (options: LanguagePackOptions): void => openMake("fp3d-language-pack-dialog", options);
