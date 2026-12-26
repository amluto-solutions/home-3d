// "What shows" (#247, #824): what the 3D view draws, as one page of the menu behind "More" (view-more.ts has its heading, Back
// and the X). Its rows are the Settings page's own (settings/view-settings.ts, part of registry.ts), read from and written to
// this device's preferences under the same keys, so the two can never disagree. A lazy chunk of the main bundle
// (load-parts.ts). How the house looks is the styles' own page.

import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { defineElement } from "../define.ts";
import { devicePrefs } from "../device-prefs.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { controls, tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import type { DevicePrefs, Option, Setting, SettingsEnv } from "../settings/registry.ts";
import { optionGroups, optionText, viewLabel, viewSections, viewSetting, type ViewContext, type ViewSection } from "../settings/view-settings.ts";
import { menuCss, menuRow, menuSwitch } from "./menu-css.ts";
import { ICON, icon } from "./view-icons.ts";

/** This device's preferences, as the panel and the Settings page keep them ("home3d.<key>"). */
const prefs: DevicePrefs = devicePrefs;

export class Fp3dViewPanel extends LitElement {
  static properties = {
    hass: { attribute: false },
    context: { attribute: false },
    _open: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare context: ViewContext;
  /** The kinds of objects are unfolded. */
  private declare _open: boolean;

  constructor() {
    super();
    this.context = { floors: 1, floorOpen: false, roof: false, plan2d: false, kiosk: false };
    this._open = false;
  }

  private t(key: string, vars?: Record<string, string | number>): string {
    return translate(this.hass, key as I18nKey, vars);
  }

  private get env(): SettingsEnv {
    return { building: null, hass: this.hass, prefs };
  }

  /** A row changed: written where the Settings page writes it, then the panel reads its preferences again. */
  private write(s: Setting, value: unknown): void {
    void s.write?.(this.env, value as never);
    this.emit("view-change", { id: s.id });
    this.requestUpdate();
  }

  private emit(type: string, detail: unknown = null): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  private options(s: Setting): Option[] {
    const c = s.control;
    return c.kind === "select" || c.kind === "segment" || c.kind === "checks" ? (typeof c.options === "function" ? c.options(this.env) : c.options) : [];
  }

  /** Every choice looks the same, two values or ten. */
  private choice(s: Setting, label: string) {
    const value = s.read(this.env);
    return html`<label class="row pick" title=${s.hint ? this.t(s.hint) : nothing}><span>${label}</span>
      <select aria-label=${label} @change=${(e: Event) => this.write(s, (e.target as HTMLSelectElement).value)}>
        ${optionGroups(this.options(s)).map(({ group, raw, options }) => {
          const list = options.map((o) => html`<option value=${o.value} ?selected=${value === o.value}>${optionText(o, (k, v) => this.t(k, v))}</option>`);
          return group ? html`<optgroup label=${raw ? group : this.t(group)}>${list}</optgroup>` : list;
        })}
      </select>
    </label>`;
  }

  /** The kinds of objects (#268): folded with their number, then a switch for each. */
  private kinds(s: Setting, label: string) {
    const all = this.options(s);
    const shown = (s.read(this.env) as string[] | null) ?? [];
    const flip = (id: string) => this.write(s, shown.includes(id) ? shown.filter((x) => x !== id) : [...shown, id]);
    return html`<button class="row fold" aria-expanded=${this._open ? "true" : "false"} @click=${() => (this._open = !this._open)}><span>${label}</span><small>${shown.length}/${all.length}</small>${icon(ICON.right, 16)}</button>
      ${this._open ? html`<div class="in">${all.map((o) => menuSwitch(nothing, shown.includes(o.value), this.t(o.label), () => flip(o.value)))}</div>` : nothing}`;
  }

  private row(id: string): TemplateResult | typeof nothing {
    const s = viewSetting(id);
    if (!s) return nothing;
    const label = this.t(viewLabel(s));
    if (s.control.kind === "checks") return this.kinds(s, label);
    if (s.control.kind === "switch") return menuSwitch(nothing, !!s.read(this.env), label, () => this.write(s, !s.read(this.env)), s.hint ? this.t(s.hint) : undefined);
    return this.choice(s, label);
  }

  private section(section: ViewSection) {
    // the weather stands beside the clock, so its switch shows while a clock does (#333)
    const rows = section.rows.filter((r) => r.id !== "clock_weather" || viewSetting("clock")?.read(this.env) !== "off");
    const title = this.t(section.title);
    return html`<section aria-label=${title}><h3>${title}</h3><div class="list">${rows.map((r) => this.row(r.id))}</div></section>`;
  }

  protected render() {
    return html`${viewSections(this.context).map((s) => this.section(s))}
    ${this.context.kiosk ? nothing : html`<div class="list last">${menuRow(ICON.gear, this.t("view_more_settings"), () => this.emit("open-settings", { section: "view3d", id: null }))}</div>`}`;
  }

  static styles = [
    tokens,
    controls,
    menuCss,
    css`
      :host {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 18px;
        font-size: 0.9375rem;
        color: var(--fp3d-text);
      }
      .list .row {
        min-height: 52px;
        font-size: 1rem;
      }
      .fold svg {
        transition: rotate 0.15s;
      }
      .fold[aria-expanded="true"] svg {
        rotate: 90deg;
      }
      .in {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        margin-inline-start: 10px;
        border-inline-start: 2px solid var(--fp3d-line);
      }
      .in .row {
        min-height: 46px;
      }
      .last {
        padding-top: 8px;
        border-top: 1px solid var(--fp3d-line);
      }
    `,
  ];
}

defineElement("fp3d-view-panel", Fp3dViewPanel);
