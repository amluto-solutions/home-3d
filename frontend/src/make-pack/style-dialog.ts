// "Share" of an own style, and "Share my styles as a pack" (#792, #838): its name, who made it, one button, and the steps
// that follow. Ids, more styles and the words about the pack have a value already and stand under "More".

import { css, html, nothing } from "lit";
import { defineElement } from "../define.ts";
import type { CustomStyle } from "../looks.ts";
import { styleSwatch, swatchCss } from "../style-swatch.ts";
import { MakeDialog, openMake, remember, remembered, type MakeOptions } from "./make-dialog.ts";
import { styleEntry, styleIdOf, stylePackFiles, type PickedStyle } from "./pack-files.ts";
import { styleFaults, type Fault } from "./pack-rules.ts";

export interface StylePackOptions extends MakeOptions {
  /** The plan's own styles. */
  styles: readonly CustomStyle[];
  /** The one that is chosen where the dialog was opened. */
  picked?: string;
}

interface Row {
  on: boolean;
  name: string;
  /** The English name, on a page in another language. */
  english: string;
  id: string;
  /** The id follows the name until somebody types one, or the style was shared before. */
  follows: boolean;
}

export class StylePackDialog extends MakeDialog<StylePackOptions> {
  private readonly rows = new Map<string, Row>();
  /** The style it was opened for (else the first that is ticked): it stands first. */
  private lead = "";
  /** The pack is named like its style until somebody names it. */
  private namedByStyle = false;
  private moreOpen = false;

  private get code(): string {
    return this.options.lang.toLowerCase().startsWith("zh-hant") ? "zh-hant" : this.options.lang.toLowerCase().split(/[-_]/)[0]!;
  }

  connectedCallback(): void {
    super.connectedCallback();
    const { style, by } = remembered();
    const { styles, picked } = this.options;
    for (const s of styles) {
      const had = style?.styles?.[s.id];
      const on = style ? !!had || s.id === picked : picked ? s.id === picked : true;
      this.rows.set(s.id, { on, name: s.name, english: had?.english ?? "", id: had?.id ?? "", follows: !had });
    }
    if (style) {
      const { styles: _styles, ...details } = style;
      this.details = { ...details, release: style.release + 1, note: "" };
      this.idFollows = false;
    } else this.setDetails({ publisher: by ?? "" }, "style");
    this.lead = picked && this.rows.has(picked) ? picked : (this.on[0]?.id ?? styles[0]?.id ?? "");
    this.namedByStyle = !style;
    this.followIds();
  }

  protected get heading(): string {
    const name = this.rows.get(this.lead)?.name;
    return this.options.picked && name ? `${this.t("own_style_share")}: ${name}` : this.t("mp_share_styles");
  }

  private get on(): CustomStyle[] {
    return this.options.styles.filter((s) => this.rows.get(s.id)?.on);
  }

  private followIds(): void {
    const used = [...this.rows.values()].filter((r) => !r.follows).map((r) => r.id);
    for (const r of this.rows.values())
      if (r.follows) {
        r.id = styleIdOf(r.english || r.name, used);
        used.push(r.id);
      }
    if (this.namedByStyle) this.setDetails({ name: this.rows.get(this.lead)?.name ?? "" }, "style");
  }

  private set(id: string, patch: Partial<Row>): void {
    Object.assign(this.rows.get(id)!, patch);
    this.followIds();
    this._tick++;
  }

  private pickedStyle(own: CustomStyle): PickedStyle {
    const r = this.rows.get(own.id)!;
    const names = this.code === "en" ? { en: r.name.trim() } : { ...(r.english.trim() ? { en: r.english.trim() } : {}), [this.code]: r.name.trim() };
    return { own, id: r.id.trim(), names };
  }

  /** What is wrong with a style, by the place where it is changed. */
  private faults(own: CustomStyle): { id: Fault[]; name: Fault[]; english: Fault[]; look: Fault[] } {
    const { names, ...rest } = this.pickedStyle(own);
    const of = (n: Record<string, string>): Fault[] => styleFaults(styleEntry({ ...rest, names: n }), this.details.id.trim());
    const plain = of({ en: "x7" });
    const extra = (n: string): Fault[] => of({ en: n }).filter((f) => !plain.some((p) => p.text === f.text && JSON.stringify(p.vars) === JSON.stringify(f.vars)));
    const look = plain.filter((f) => f.code === "style_contrast");
    return { id: plain.filter((f) => !look.includes(f)), name: extra(names[this.code] ?? ""), english: this.code !== "en" && names.en ? extra(names.en) : [], look };
  }

  protected faultText(f: Fault): string {
    return f.vars?.field === "name" ? this.t(f.text, { ...f.vars, field: this.t("mp_style_name") }) : f.at === "id" && f.text === "mp_bad_style_id" ? this.t(f.text) : super.faultText(f);
  }

  private renderRow(own: CustomStyle, lead = false) {
    const r = this.rows.get(own.id)!;
    const faults = r.on ? this.faults(own) : null;
    const twice = r.on && this.on.some((o) => o.id !== own.id && this.rows.get(o.id)!.id === r.id);
    const at = `mp-${own.id}`;
    // of the style itself only its name is asked; its id stands under "More"
    const name = html`${this.field({ id: `${at}-n`, label: this.t("mp_style_name"), value: r.name, set: (n) => this.set(own.id, { name: n }), fault: faults?.name[0] })}
      ${(faults?.look ?? []).map((f) => html`<p class="mp-fault">${this.t(f.text, f.vars)}</p>`)}`;
    if (lead) return html`<div class="mp-lead">${styleSwatch({ ...own, base: own.base })}${name}</div>`;
    return html`<li class="mp-style">
      <label class="mp-pick"><input type="checkbox" .checked=${r.on} @change=${(e: Event) => this.set(own.id, { on: (e.target as HTMLInputElement).checked })} />${styleSwatch({ ...own, base: own.base })}<b>${own.name}</b></label>
      ${faults
        ? html`${own.id === this.lead ? nothing : name}
            ${this.code === "en" ? nothing : this.field({ id: `${at}-e`, label: this.t("mp_style_english"), value: r.english, set: (english) => this.set(own.id, { english }), fault: faults.english[0], optional: true, hint: this.t("mp_style_english_hint") })}
            ${this.field({
              id: `${at}-i`,
              label: this.t("mp_style_id"),
              value: r.id,
              set: (id) => this.set(own.id, id.trim() ? { id, follows: false } : { follows: true }),
              fault: twice ? { code: "invalid_content", text: "mp_style_twice", vars: { field: r.id } } : faults.id[0],
              hint: this.t("mp_style_id_hint"),
              code: true,
            })}`
        : nothing}
    </li>`;
  }

  private get ok(): boolean {
    const on = this.on;
    const ids = on.map((s) => this.rows.get(s.id)!.id);
    return on.length > 0 && new Set(ids).size === ids.length && !this.detailFaults().length && on.every((s) => Object.values(this.faults(s)).every((f) => !f.length));
  }

  private async download(): Promise<void> {
    // a fault under "More" is shown, not only spoken of
    const lead = this.options.styles.find((s) => s.id === this.lead)!;
    const { id, english } = this.faults(lead);
    if (id.length || english.length || !this.rows.get(this.lead)!.on || this.detailFaults().some((f) => f.at !== "publisher") || this.on.some((s) => s !== lead && Object.values(this.faults(s)).some((f) => f.length))) this.moreOpen = true;
    if (!this.ready(this.ok)) return;
    const on = this.on;
    const d = { ...this.details, id: this.details.id.trim() };
    const files = stylePackFiles(d, on.map((s) => this.pickedStyle(s)));
    remember({ by: d.publisher.trim(), style: { ...d, styles: Object.fromEntries(on.map((s) => [s.id, { id: this.rows.get(s.id)!.id, english: this.rows.get(s.id)!.english }])) } });
    await this.saveZip(`${d.id}.zip`, files);
  }

  protected body() {
    const { styles } = this.options;
    if (!styles.length) return html`<p>${this.t("mp_styles_none")}</p>`;
    if (this._made) return html`${this.renderNext("style", this.shareSteps(this.details.id.trim()))}<div class="mp-actions"><button type="button" class="fp3d-btn" @click=${() => (this._made = null)}>${this.t("mp_back")}</button></div>`;
    const lead = styles.find((s) => s.id === this.lead)!;
    return html`<p>${this.t("mp_style_intro")}</p>
      ${this.renderRow(lead, true)} ${this.renderBy("style")}
      <section class="mp-steps">
        <h3>${this.t("mp_style_steps")}</h3>
        <ol>
          ${["mp_short_unpack", "mp_short_github", "mp_short_site"].map((k) => html`<li>${this.t(k)}</li>`)}
        </ol>
      </section>
      <details .open=${this.moreOpen} @toggle=${(e: Event) => (this.moreOpen = (e.target as HTMLDetailsElement).open)}>
        <summary>${this.t("mp_style_more")}</summary>
        <div class="mp-two" @input=${(e: Event) => (e.target as HTMLElement).id === "mp-name" && (this.namedByStyle = false)}>
          <section class="mp-card">
            <h3>${this.t("mp_styles_pick")}</h3>
            <ul class="mp-styles">
              ${styles.map((s) => this.renderRow(s))}
            </ul>
          </section>
          ${this.renderDetails("style", false)}
        </div>
      </details>
      <div class="mp-actions mp-foot">
        <button type="button" class="fp3d-btn fp3d-primary" @click=${() => this.download()}>${this.t("mp_style_get")}</button>
        ${this._tried && !this.ok ? html`<p class="mp-fault" role="alert">${this.t(this.on.length ? "mp_fix_first" : "mp_pick_first")}</p>` : nothing}
      </div>`;
  }

  static styles = [
    ...MakeDialog.css,
    swatchCss,
    css`
      .mp {
        max-width: 720px;
      }
      .mp-field input,
      .mp-field textarea {
        min-height: 44px;
        max-width: 420px;
      }
      .mp-head button,
      .mp-actions button {
        min-height: 44px;
      }
      .mp-lead {
        display: grid;
        gap: 12px;
        max-width: 420px;
      }
      .mp-steps {
        display: grid;
        gap: 8px;
      }
      .mp-steps h3 {
        margin: 0;
        font-size: 16px;
      }
      summary {
        min-height: 44px;
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 600;
        cursor: pointer;
      }
      summary::before {
        content: "›";
        font-size: 1.4em;
        line-height: 1;
        transition: rotate 150ms;
      }
      [open] > summary::before {
        rotate: 90deg;
      }
      @media (prefers-reduced-motion: reduce) {
        summary::before {
          transition: none;
        }
      }
      .mp-styles {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 12px;
      }
      .mp-style {
        display: grid;
        gap: 10px;
      }
      .mp-style + .mp-style {
        border-top: 1px solid var(--fp3d-line);
        padding-top: 12px;
      }
      .mp-pick {
        display: grid;
        grid-template-columns: auto 84px 1fr;
        gap: 10px;
        align-items: center;
        min-height: 44px;
        cursor: pointer;
      }
      .mp-pick input {
        width: 20px;
        height: 20px;
        accent-color: var(--fp3d-primary);
      }
    `,
  ];
}

defineElement("fp3d-style-pack-dialog", StylePackDialog);

export const openStylePack = (options: StylePackOptions): void => openMake("fp3d-style-pack-dialog", options);

