// "Recent changes" in More (#835): the settings changed on this device, the newest first, each with Undo. What a change is
// called and how it goes back is changes.ts; this page only draws the list. Changes of the plan are not in it: one row
// leads to the restore points, which have them. A chunk of its own (load-parts.ts).

import { css, html, LitElement, nothing } from "lit";
import { CHANGES_EVENT, changesFor, undoChange, type Change } from "../changes.ts";
import { defineElement } from "../define.ts";
import { translate, uiLanguage, type I18nKey } from "../i18n.ts";
import { tokens } from "../styles.ts";
import { dateLanguage } from "../time-format.ts";
import { formatTime, timeStyleOf } from "../time-text.ts";
import type { HomeAssistant } from "../types.ts";
import { ICON, icon } from "./view-icons.ts";

const DAY = 86_400_000;
const midnight = (at: number): number => new Date(at).setHours(0, 0, 0, 0);

/** "Today", "Yesterday", then the date, in the language of the page. */
export function dayName(at: number, now: number, language: string | undefined): string {
  const days = Math.round((midnight(at) - midnight(now)) / DAY);
  const name = days > -2 ? new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(days, "day") : new Intl.DateTimeFormat(language, { weekday: "long", day: "numeric", month: "long" }).format(at);
  return name.charAt(0).toLocaleUpperCase(language) + name.slice(1);
}

export class Fp3dRecentChanges extends LitElement {
  static properties = { hass: { attribute: false }, canEdit: { attribute: false }, phone: { attribute: false } };
  declare hass: HomeAssistant | undefined;
  declare canEdit: boolean;
  declare phone: boolean;

  constructor() {
    super();
    this.canEdit = false;
    this.phone = false;
  }

  private readonly again = (): void => this.requestUpdate();

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener(CHANGES_EVENT, this.again);
    // another tab of this browser
    window.addEventListener("storage", this.again);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener(CHANGES_EVENT, this.again);
    window.removeEventListener("storage", this.again);
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private async back(c: Change, e: Event): Promise<void> {
    const buttons = () => [...this.renderRoot.querySelectorAll<HTMLElement>(".undo")];
    const at = buttons().indexOf(e.currentTarget as HTMLElement);
    if (!(await undoChange(c.id))) return;
    await this.updateComplete;
    // the row is gone: the keyboard goes on with the next one
    (buttons()[Math.min(at, buttons().length - 1)] ?? this.renderRoot.querySelector<HTMLElement>("p"))?.focus({ preventScroll: true });
  }

  private value(v: string) {
    return /^#[0-9a-f]{6}$/i.test(v) ? html`<i style="background:${v}"></i><bdi>${v}</bdi>` : html`<bdi>${v}</bdi>`;
  }

  private row(c: Change) {
    const what = c.now ? html`${c.old ? html`${this.value(c.old)} <span aria-hidden="true">→</span> ` : nothing}<b>${this.value(c.now)}</b>` : nothing;
    const whose = this.t(c.home === null ? (this.phone ? "home_this_phone" : "home_this_screen") : "chg_whole_home");
    return html`<li>
      <div>
        <strong>${c.name}</strong>
        ${what === nothing ? nothing : html`<span class="what">${what}</span>`}
        <small>${formatTime(c.at, timeStyleOf(this.hass))} · ${whose}</small>
      </div>
      <button class="undo" aria-label=${`${this.t("undo")}: ${c.name}${c.now ? `: ${c.now}` : ""}`} @click=${(e: Event) => void this.back(c, e)}>${this.t("undo")}</button>
    </li>`;
  }

  protected render() {
    const now = Date.now();
    const lang = dateLanguage(this.hass, uiLanguage(this.hass));
    const days = new Map<string, Change[]>();
    for (const c of changesFor(this.canEdit)) {
      const day = dayName(c.at, now, lang);
      days.set(day, [...(days.get(day) ?? []), c]);
    }
    return html`${days.size
        ? [...days].map(([day, list]) => html`<section><h3>${day}</h3><ul>${list.map((c) => this.row(c))}</ul></section>`)
        : html`<p tabindex="-1">${this.t("chg_empty")}</p>`}
      ${this.canEdit
        ? html`<button class="plan" @click=${() => this.dispatchEvent(new CustomEvent("recent-plan"))}>${icon(ICON.pencil, 22)}<span>${this.t("chg_plan")}</span>${icon(ICON.right, 16)}</button>`
        : nothing}`;
  }

  static styles = [
    tokens,
    css`
      :host {
        display: grid;
        gap: 14px;
        color: var(--fp3d-text);
      }
      h3 {
        margin: 0 0 6px 4px;
        font: 600 0.9375rem var(--fp3d-font);
        color: var(--fp3d-muted);
      }
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
        display: grid;
        gap: 8px;
      }
      li {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 0;
        padding-inline: 16px 6px;
        border-radius: 16px;
        background: color-mix(in srgb, var(--fp3d-text) 7%, transparent);
      }
      li > div {
        flex: 1;
        min-width: 0;
        display: grid;
        gap: 2px;
        overflow-wrap: anywhere;
      }
      strong {
        font-weight: 600;
        font-size: 1.0625rem;
        line-height: 1.3;
      }
      .what {
        color: var(--fp3d-muted);
      }
      .what b {
        color: var(--fp3d-text);
        font-weight: 600;
      }
      .what i {
        display: inline-block;
        width: 0.9em;
        height: 0.9em;
        margin-inline-end: 0.3em;
        vertical-align: -0.1em;
        border-radius: 50%;
        box-shadow: 0 0 0 1px var(--fp3d-line);
      }
      small {
        font-size: 0.875rem;
        color: var(--fp3d-muted);
      }
      button {
        font: inherit;
        color: inherit;
        border: 0;
        background: none;
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      @media (hover: hover) {
        button:hover {
          background: color-mix(in srgb, currentColor 12%, transparent);
        }
      }
      button:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -2px;
      }
      .undo {
        flex: none;
        min-width: 76px;
        min-height: 48px;
        padding: 0 16px;
        border-radius: 999px;
        color: var(--fp3d-accent);
        font-weight: 700;
      }
      p {
        margin: 8px 4px;
        line-height: 1.45;
        color: var(--fp3d-muted);
        outline: none;
      }
      .plan {
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 58px;
        padding: 4px 10px;
        border-radius: 16px;
        font-size: 1.0625rem;
        font-weight: 500;
        text-align: start;
      }
      .plan span {
        flex: 1;
      }
      .plan svg {
        flex: none;
        color: var(--fp3d-muted);
      }
      .plan svg:first-child {
        color: var(--fp3d-accent);
      }
      :host(:dir(rtl)) .plan svg:last-child {
        scale: -1 1;
      }
    `,
  ];
}

defineElement("fp3d-recent-changes", Fp3dRecentChanges);
