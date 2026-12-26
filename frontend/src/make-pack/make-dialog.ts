// What the three dialogs of "make a pack" share: the box, its fields with the fault under each, the part about the pack
// itself (id, name, who made it), and what a device remembers of it, so that a second release takes no typing.

import { backPane } from "../back-pane.ts";
import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { dress } from "../components/ask-dialog.ts";
import { modalFocus } from "../dialog-focus.ts";
import { save } from "../export/files.ts";
import { controls, tokens } from "../styles.ts";
import { PACKS_ADD } from "../pack-kinds.ts";
import { onVeil } from "../veil.ts";
import { GUIDES, packIdOf, type Details } from "./pack-files.ts";
import { packIdFault, plainFault, publisherFault, type Fault } from "./pack-rules.ts";
import { writeZip } from "./zip-write.ts";

export interface MakeOptions {
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** The language of the page ("de", "en-GB"). */
  lang: string;
  /** The element that opened the dialog (for its look). */
  from?: Element | null;
}

// ---------------------------------------------------------------------------------------------------- what is remembered

/** A pack somebody made on this device: what was typed, and the style ids it gave (a screen remembers a style by them). */
export interface Remembered extends Details {
  styles?: Record<string, { id: string; english: string }>;
}
interface Memory {
  by?: string;
  style?: Remembered;
  languages?: Record<string, Remembered>;
}
const KEY = "home3d.make-pack";

export function remembered(): Memory {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Memory | null;
    return kept && typeof kept === "object" ? kept : {};
  } catch {
    return {};
  }
}

export function remember(patch: Memory): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...remembered(), ...patch }));
  } catch {
    // a private window: the next pack is typed again
  }
}

// ---------------------------------------------------------------------------------------------------- the box

export abstract class MakeDialog<O extends MakeOptions> extends LitElement {
  static properties = { _tick: { state: true }, _tried: { state: true }, _made: { state: true } };

  options!: O;
  declare _tick: number;
  /** The button was pressed while something was wrong: every fault shows from then on. */
  protected declare _tried: boolean;
  /** The file that was handed over: what comes next shows. */
  protected declare _made: string | null;
  /** The fields somebody typed in: their faults show. */
  private readonly touched = new Set<string>();

  constructor() {
    super();
    this._tick = 0;
    this._tried = false;
    this._made = null;
  }

  protected t(key: string, vars?: Record<string, string | number>): string {
    return this.options.t(key, vars);
  }

  protected close = (): void => this.remove();

  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    this.close();
  };

  protected abstract get heading(): string;
  protected abstract body(): unknown;

  protected render(): TemplateResult {
    void this._tick;
    return html`<div class="mp-veil" @click=${(e: Event) => onVeil(e) && this.close()} @keydown=${this.onKey}>
      <div class="mp" role="dialog" aria-modal="true" aria-labelledby="mp-title" tabindex="-1" ${modalFocus()} ${backPane("make-pack", this.close)}>
        <header class="mp-head">
          <h2 id="mp-title">${this.heading}</h2>
          <button type="button" class="fp3d-btn mp-close" @click=${this.close}>${this.t("close")}</button>
        </header>
        <div class="mp-body">${this.body()}</div>
      </div>
    </div>`;
  }

  // -------------------------------------------------------------------------------------------------- fields

  protected faultText(f: Fault): string {
    // a field of a file is named as the file names it; a field of this dialog by its label
    return this.t(f.text, { ...f.vars, ...(f.vars?.field ? { field: this.fieldName(String(f.vars.field)) } : {}) });
  }

  protected fieldName(field: string): string {
    const label = { id: "mp_id", name: "mp_pack_name", publisher: "mp_by", description: "mp_about", release: "mp_release", release_note: "mp_release_note" }[field];
    return label ? this.t(label) : field;
  }

  protected field(o: { id: string; label: string; value: string; set: (v: string) => void; fault?: Fault | null; hint?: string; optional?: boolean; area?: boolean; number?: boolean; code?: boolean }): TemplateResult {
    const { id } = o;
    const fault = o.fault && (this._tried || this.touched.has(id)) ? this.faultText(o.fault) : "";
    const input = (e: Event): void => {
      this.touched.add(id);
      o.set((e.target as HTMLInputElement).value);
      this._tick++;
    };
    const described = [o.hint ? `${id}-h` : "", fault ? `${id}-f` : ""].filter(Boolean).join(" ");
    return html`<div class="mp-field">
      <label for=${id}>${o.label}${o.optional ? html` <span class="mp-soft">(${this.t("mp_optional")})</span>` : nothing}</label>
      ${o.area
        ? html`<textarea id=${id} rows="2" .value=${o.value} aria-invalid=${String(!!fault)} aria-describedby=${described || nothing} @input=${input}></textarea>`
        : html`<input id=${id} class=${o.code ? "mp-code" : ""} type=${o.number ? "number" : "text"} min=${o.number ? 1 : nothing} step=${o.number ? 1 : nothing} spellcheck=${o.code ? "false" : nothing} autocapitalize=${o.code ? "off" : nothing} .value=${o.value} aria-invalid=${String(!!fault)} aria-describedby=${described || nothing} @input=${input} />`}
      ${fault ? html`<p class="mp-fault" id="${id}-f">${fault}</p>` : nothing} ${o.hint ? html`<p class="mp-soft" id="${id}-h">${o.hint}</p>` : nothing}
    </div>`;
  }

  // -------------------------------------------------------------------------------------------------- about the pack

  protected details: Details = { id: "", name: "", publisher: "", description: "", release: 1, note: "" };
  /** The id follows the name and the author until somebody types one, or the pack is shared already. */
  protected idFollows = true;

  protected setDetails(patch: Partial<Details>, kind: "style" | "language"): void {
    this.details = { ...this.details, ...patch };
    if (this.idFollows) this.details.id = packIdOf(this.details.publisher, this.details.name, kind);
  }

  protected detailFaults(): Fault[] {
    const d = this.details;
    const release = Number.isInteger(d.release) && d.release >= 1 && d.release <= 100_000 ? null : ({ code: "invalid_content", text: "mp_whole", at: "release", vars: { field: "release", max: 100_000 } } as Fault);
    return [plainFault("name", d.name.trim()), publisherFault(d.publisher.trim()), packIdFault(d.id.trim()), plainFault("description", d.description.trim()), release, plainFault("release_note", d.note.trim())].filter((f): f is Fault => !!f);
  }

  /** Who made it: the one thing about a pack that nothing can guess. */
  protected renderBy(kind: "style" | "language"): TemplateResult {
    return this.field({ id: "mp-by", label: this.t("mp_by"), value: this.details.publisher, set: (publisher) => this.setDetails({ publisher }, kind), fault: this.detailFaults().find((f) => f.at === "publisher"), hint: this.t("mp_by_hint") });
  }

  protected renderDetails(kind: "style" | "language", by = true): TemplateResult {
    const d = this.details;
    const faults = this.detailFaults();
    const fault = (at: string): Fault | undefined => faults.find((f) => f.at === at);
    return html`<section class="mp-card">
      <h3>${this.t("mp_details")}</h3>
      ${this.field({ id: "mp-name", label: this.t("mp_pack_name"), value: d.name, set: (name) => this.setDetails({ name }, kind), fault: fault("name") })}
      ${by ? this.renderBy(kind) : nothing}
      ${this.field({ id: "mp-about", label: this.t("mp_about"), value: d.description, set: (description) => this.setDetails({ description }, kind), fault: fault("description"), area: true, optional: true })}
      ${this.field({
        id: "mp-id",
        label: this.t("mp_id"),
        value: d.id,
        set: (id) => {
          this.idFollows = !id.trim();
          this.setDetails({ id }, kind);
        },
        fault: fault("id"),
        hint: this.t("mp_id_hint"),
        code: true,
      })}
      ${this.field({ id: "mp-release", label: this.t("mp_release"), value: String(d.release || ""), set: (v) => this.setDetails({ release: v.trim() ? Number(v) : 0 }, kind), fault: fault("release"), hint: this.t("mp_release_hint"), number: true })}
      ${d.release > 1 ? this.field({ id: "mp-note", label: this.t("mp_release_note"), value: d.note, set: (note) => this.setDetails({ note }, kind), fault: fault("release_note"), optional: true }) : nothing}
    </section>`;
  }

  // -------------------------------------------------------------------------------------------------- handing over

  /** Whether nothing is wrong; else every fault shows and the first wrong field takes the focus. */
  protected ready(ok: boolean): boolean {
    if (ok) return true;
    this._tried = true;
    void this.updateComplete.then(() => {
      const wrong = this.renderRoot.querySelector<HTMLElement>('.mp-body [aria-invalid="true"], .mp-body .mp-fault');
      wrong?.scrollIntoView({ block: "center" });
      wrong?.focus({ preventScroll: true });
    });
    return false;
  }

  protected async saveZip(name: string, files: Record<string, string>): Promise<void> {
    save(name, (await writeZip(files)) as BlobPart, "application/zip");
    this._made = name;
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>(".mp-next")?.focus();
  }

  /** What to do with the file, in steps. */
  protected renderNext(kind: "style" | "language", steps: unknown[]): TemplateResult {
    return html`<section class="mp-card mp-next" tabindex="-1" aria-labelledby="mp-next">
      <p class="mp-ok">${this.t("mp_made", { file: this._made ?? "" })}</p>
      <h3 id="mp-next">${this.t("mp_next")}</h3>
      <ol>
        ${steps.map((s) => html`<li>${s}</li>`)}
      </ol>
      <p><a href=${GUIDES[kind]} target="_blank" rel="noreferrer noopener">${this.t("mp_guide")}</a></p>
    </section>`;
  }

  /** The way to the packs website, the same for both kinds. */
  protected shareSteps(folder: string): unknown[] {
    return [
      this.t("mp_step_unzip", { folder }),
      html`${this.t("mp_step_github")} <a href="https://github.com/new" target="_blank" rel="noreferrer noopener">github.com/new</a>`,
      html`${this.t("mp_step_site")} <a href=${PACKS_ADD} target="_blank" rel="noopener noreferrer">${PACKS_ADD.slice(8)}</a>`,
    ];
  }

  static css = [
    tokens,
    controls,
    css`
      :host {
        position: fixed;
        inset: 0;
        /* above the styles page it opens from (31), under a question (ask-dialog.ts) */
        z-index: 60;
        font-size: 14px;
      }
      .mp-veil {
        position: absolute;
        inset: 0;
        background: rgba(2, 4, 10, 0.6);
        display: grid;
        place-items: center;
        padding: 12px;
      }
      .mp {
        width: min(940px, 100%);
        max-height: 100%;
        overflow: auto;
        overscroll-behavior: contain;
        background: var(--fp3d-chrome-solid, #0d1424);
        color: var(--fp3d-text);
        border: 1px solid var(--fp3d-line);
        border-radius: 16px;
        box-sizing: border-box;
        outline: none;
      }
      .mp-head {
        position: sticky;
        top: 0;
        z-index: 2;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px;
        background: var(--fp3d-chrome-solid, #0d1424);
        border-bottom: 1px solid var(--fp3d-line);
      }
      .mp-head h2 {
        margin: 0;
        font-size: 20px;
      }
      .mp-close {
        margin-inline-start: auto;
      }
      .mp-body {
        padding: 14px 16px 16px;
        display: grid;
        gap: 14px;
      }
      .mp-body p {
        margin: 0;
      }
      .mp-two {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        gap: 14px;
        align-items: start;
      }
      @media (max-width: 760px) {
        .mp-two {
          grid-template-columns: minmax(0, 1fr);
        }
      }
      .mp-card {
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        padding: 12px 14px 14px;
        display: grid;
        gap: 12px;
        align-content: start;
        outline: none;
      }
      .mp-card h3 {
        margin: 0;
        font-size: 16px;
      }
      .mp-soft {
        color: var(--fp3d-muted);
        font-size: 13px;
        font-weight: 400;
      }
      .mp-fault {
        color: var(--fp3d-danger);
        font-size: 13px;
      }
      .mp-ok {
        font-weight: 600;
      }
      .mp-field {
        display: grid;
        gap: 4px;
      }
      .mp-field label {
        font-weight: 600;
      }
      .mp-field input,
      .mp-field textarea,
      .mp-field select {
        font: inherit;
        color: var(--fp3d-text);
        background: var(--fp3d-field, transparent);
        border: 1px solid var(--fp3d-line);
        border-radius: 8px;
        padding: 8px 10px;
        min-height: 40px;
        width: 100%;
        box-sizing: border-box;
      }
      .mp-field select option {
        background: var(--fp3d-chrome-solid, #0d1424);
        color: var(--fp3d-text);
      }
      .mp-field textarea {
        resize: vertical;
      }
      .mp-field input[type="number"] {
        width: 110px;
      }
      .mp-field [aria-invalid="true"] {
        border-color: var(--fp3d-danger);
      }
      .mp-code {
        font-family: ui-monospace, Consolas, monospace !important;
      }
      /* the button of a long form stays in sight */
      .mp-foot {
        position: sticky;
        bottom: 0;
        margin: 0 -16px -16px;
        padding: 12px 16px;
        background: var(--fp3d-chrome-solid, #0d1424);
        border-top: 1px solid var(--fp3d-line);
      }
      .mp-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      .mp a {
        color: var(--fp3d-accent);
        overflow-wrap: anywhere;
      }
      .mp ol {
        margin: 0;
        padding-inline-start: 22px;
        display: grid;
        gap: 8px;
      }
    `,
  ];
}

/** Open one of the dialogs over the page (one at a time). */
export function openMake<O extends MakeOptions>(tag: string, options: O): void {
  for (const el of document.querySelectorAll("[data-make-pack]")) el.remove();
  const el = document.createElement(tag) as MakeDialog<O>;
  el.options = options;
  el.dataset.makePack = "";
  dress(el, options.from);
  document.body.append(el);
}
