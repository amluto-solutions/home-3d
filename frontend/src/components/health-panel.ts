// The device health layer's button and list (#619): a button on the 3D view with the counts (unavailable, low battery,
// update), and under it the list of the placed devices that need a look, worst first, each with "Show in 3D". A chunk
// of its own (loaded by the 3D view the first time the layer is switched on): a wall tablet without the layer carries
// none of it. It also hands the 3D view the report (health.ts), so the working out loads with it.

import { defineElement } from "../define.ts";
import { css, html, LitElement, nothing, unsafeCSS } from "lit";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import { entityName } from "../devices.ts";
import { formatNumber, translate, uiLanguage, type I18nKey } from "../i18n.ts";
import { PHONE_MEDIA } from "../phone.ts";
import { tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { healthBadgeSvg, type HealthBadge } from "../viewer/health-badge.ts";
import type { Building } from "../model.ts";
import { goneLinks, homeReady } from "../plan-faults.ts";
import { healthBadges, healthReport, type HealthIssue, type HealthKind, type HealthLimits, type HealthReport } from "../health.ts";

export { healthBadges, healthReport };

/** What a pin with a badge carries (viewer3d.ts DeviceMarker): the kind, its words and its symbol. */
export interface HealthPin {
  health: HealthBadge;
  healthText: string;
  healthSvg: string;
}

const WORD: Record<HealthBadge, I18nKey> = { unavailable: "health_unavailable", battery: "health_battery_low", update: "health_update", updating: "health_updating" };

/** What the list says, as text: a report that says the same is kept (the list does not redraw). */
const sigOf = (r: HealthReport) => JSON.stringify(r.list.map((i) => [i.entity, i.kind, i.level, i.since, i.installing, i.version]));
const sigs = new WeakMap<HealthReport, string>();

/**
 * One pass of the layer for the 3D view: the report (the previous one while it says the same) and the badges of the
 * pins (a pin of every placed entity of a device that needs a look).
 */
export function healthPass(hass: HomeAssistant, ids: string[], limits: HealthLimits, now: number, prev: HealthReport | null): { report: HealthReport; pins: Map<string, HealthPin> } {
  const fresh = healthReport(hass, ids, limits, now);
  const sig = sigOf(fresh);
  // the next look and the entities to watch are new each pass; the list itself is kept while it reads the same
  const report = prev && sigs.get(prev) === sig ? Object.assign(prev, { next: fresh.next, watched: fresh.watched, byEntity: fresh.byEntity }) : fresh;
  sigs.set(report, sig);
  const pins = new Map<string, HealthPin>();
  for (const [id, badge] of healthBadges(report)) pins.set(id, { health: badge, healthText: translate(hass, WORD[badge]), healthSvg: healthBadgeSvg(badge) });
  return { report, pins };
}

/** A short "12 min", "3 h", "2 d" in the page's language. */
export function shortDuration(lang: string, ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  const [value, unit] = min < 60 ? [min, "minute"] : min < 48 * 60 ? [Math.round(min / 60), "hour"] : [Math.round(min / 1440), "day"];
  try {
    return new Intl.NumberFormat(lang, { style: "unit", unit, unitDisplay: "short" }).format(value);
  } catch {
    return `${value} ${unit === "minute" ? "min" : unit === "hour" ? "h" : "d"}`;
  }
}

/** The badge a line shows ("updating" while an update installs). */
export const badgeOf = (issue: HealthIssue): HealthBadge => (issue.kind === "update" && issue.installing ? "updating" : issue.kind);

/** What a line of the list says about its device. */
export function issueText(hass: HomeAssistant | undefined, issue: HealthIssue, now: number): string {
  const t = (key: I18nKey, vars?: Record<string, string | number>) => translate(hass, key, vars);
  switch (issue.kind) {
    case "unavailable":
      return issue.since !== null ? t("health_unavailable_for", { time: shortDuration(uiLanguage(hass), now - issue.since) }) : t("health_unavailable");
    case "battery":
      return issue.level !== null ? t("health_battery_level", { n: formatNumber(hass, issue.level, 0) }) : t("health_battery_low");
    case "update":
      return issue.installing ? t("health_updating") : issue.version ? t("health_update_to", { version: issue.version }) : t("health_update");
  }
}

/**
 * The pins' badges (a coloured edge and a small symbol on the pin's corner, viewer3d.ts and viewer2d.ts draw them). They
 * come with this chunk: the 3D view's own stylesheet, which every wall tablet loads, carries none of it.
 */
export const PIN_STYLES = css`
      /* the device health layer (#619): a coloured edge and a small symbol on the pin's corner */
      .fp3d-dev[class*="fp3d-dev-h-"] {
        opacity: 1;
        border-color: var(--fp3d-h);
        box-shadow: 0 0 0 1px var(--fp3d-h), 0 0 12px color-mix(in srgb, var(--fp3d-h) 55%, transparent);
      }
      .fp3d-dev-h-unavailable {
        --fp3d-h: #ff5c6c;
      }
      .fp3d-dev-h-battery {
        --fp3d-h: #ffb02e;
      }
      .fp3d-dev-h-update,
      .fp3d-dev-h-updating {
        --fp3d-h: #4da3ff;
      }
      .fp3d-dev-badge {
        position: absolute;
        top: -7px;
        right: -7px;
        display: grid;
        place-items: center;
        width: calc(17px * var(--fp3d-pin-k, 1));
        height: calc(17px * var(--fp3d-pin-k, 1));
        border-radius: 50%;
        background: var(--fp3d-h);
        color: #fff;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
        pointer-events: none;
      }
      .fp3d-dev-h-battery .fp3d-dev-badge {
        color: #2a1a00;
      }
      .fp3d-dev-badge svg {
        width: 70%;
        height: 70%;
      }
      .fp3d-dev-h-updating .fp3d-dev-badge svg {
        animation: fp3d-spin 1.4s linear infinite;
      }
      @keyframes fp3d-spin {
        to {
          transform: rotate(360deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .fp3d-dev-h-updating .fp3d-dev-badge svg {
          animation: none;
        }
      }
`;

/** Adds the badge styles to the 3D view's shadow root once (a style element where constructable sheets are missing). */
export function addPinStyles(root: HTMLElement | DocumentFragment): void {
  const shadow = root as ShadowRoot;
  const sheet = PIN_STYLES.styleSheet;
  if (sheet && Array.isArray(shadow.adoptedStyleSheets)) {
    if (!shadow.adoptedStyleSheets.includes(sheet)) shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, sheet];
    return;
  }
  if (root.querySelector("style[data-fp3d-health]")) return;
  const style = document.createElement("style");
  style.dataset.fp3dHealth = "";
  style.textContent = PIN_STYLES.cssText;
  root.append(style);
}

const KINDS: HealthKind[] = ["unavailable", "battery", "update"];

export class Fp3dHealthPanel extends LitElement {
  static properties = {
    hass: { attribute: false },
    report: { attribute: false },
    now: { attribute: false },
    open: { type: Boolean, reflect: true },
    plan: { attribute: false },
  };

  declare hass: HomeAssistant | undefined;
  declare report: HealthReport | null;
  /** The view's clock (time travel shows the past). */
  declare now: number;
  declare open: boolean;
  /** The plan, for somebody who may repair it (#817); null: the list says nothing about links that are gone. */
  declare plan: Building | null;
  private counted: { plan: Building; entities: unknown; n: number } | null = null;

  constructor() {
    super();
    this.report = null;
    this.now = Date.now();
    this.open = false;
    this.plan = null;
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private fire(type: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  /** Where the device is: its entity's area, else its device's. */
  private where(issue: HealthIssue): string {
    const hass = this.hass;
    const e = hass?.entities?.[issue.entity];
    const area = e?.area_id ?? (issue.device ? hass?.devices?.[issue.device]?.area_id : null) ?? null;
    return area ? (hass?.areas?.[area]?.name ?? "") : "";
  }

  private renderLine(issue: HealthIssue) {
    const hass = this.hass!;
    const name = entityName(hass, issue.entity);
    const where = this.where(issue);
    const text = issueText(hass, issue, this.now);
    return html`<li class="line h-${badgeOf(issue)}">
      <span class="badge" aria-hidden="true">${unsafeHTML(healthBadgeSvg(badgeOf(issue)))}</span>
      <span class="what"><b>${name}</b><small>${[text, where].filter(Boolean).join(" · ")}</small></span>
      <button type="button" class="show" aria-label=${`${this.t("health_show")}: ${name}`} @click=${() => this.fire("health-show", { entity: issue.entity })}>${this.t("health_show")}</button>
    </li>`;
  }

  /** How many linked entities Home Assistant does not know; counted while the list is open, again for a new plan or registry. */
  private gone(): number {
    const { plan, hass } = this;
    if (!plan || !homeReady(hass)) return 0;
    if (this.counted?.plan !== plan || this.counted.entities !== hass.entities) this.counted = { plan, entities: hass.entities, n: goneLinks(plan, hass).length };
    return this.counted.n;
  }

  protected render() {
    const r = this.report;
    if (!r || !this.hass) return nothing;
    const gone = this.open ? this.gone() : 0;
    const counts = KINDS.filter((k) => r.counts[k] > 0);
    const label = [this.t("health"), ...counts.map((k) => this.t(`health_count_${k}`, { n: r.counts[k] }))].join(", ");
    return html`<button type="button" class="chip" aria-expanded=${this.open ? "true" : "false"} aria-controls="health-list" aria-label=${label} @click=${() => this.fire("health-open", !this.open)}>
        <span class="heart" aria-hidden="true">${unsafeHTML('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l2-4 3 8 2-4h7"/></svg>')}</span>
        <span class="word">${this.t("health")}</span>
        ${counts.length
          ? counts.map((k) => html`<span class="count h-${k}" title=${this.t(`health_count_${k}`, { n: r.counts[k] })}>${unsafeHTML(healthBadgeSvg(k))}${r.counts[k]}</span>`)
          : html`<span class="count ok" aria-hidden="true">✓</span>`}
      </button>
      ${this.open
        ? html`<div class="list" id="health-list" role="region" aria-label=${this.t("health")}>
            ${r.list.length ? html`<ul>${r.list.map((issue) => this.renderLine(issue))}</ul>` : html`<p class="none">${this.t("health_none")}</p>`}
            ${gone ? html`<p class="gone"><span>${this.t("health_gone", { n: gone })}</span><button type="button" class="show" @click=${() => this.fire("health-repair", null)}>${this.t("health_repair")}</button></p>` : nothing}
          </div>`
        : nothing}`;
  }

  static styles = [
    tokens,
    css`
      :host {
        position: absolute;
        z-index: 6;
        /* over the panel's picture view-places.ts gives it a free corner */
        inset: var(--dock, auto 12px calc(12px + var(--fp3d-bottom-inset, 0px)) auto);
        display: flex;
        flex-direction: var(--dock-way, column-reverse);
        align-items: var(--dock-side, flex-end);
        gap: 6px;
        max-width: min(340px, calc(100% - 24px));
        font: 500 13px var(--fp3d-font);
        color: var(--fp3d-text);
        pointer-events: none;
      }
      .chip,
      .list {
        pointer-events: auto;
      }
      .chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 36px;
        padding: 4px 10px 4px 8px;
        border: 1px solid var(--fp3d-line);
        border-radius: 999px;
        background: var(--fp3d-chrome);
        backdrop-filter: blur(8px);
        box-shadow: var(--fp3d-shadow);
        color: inherit;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .chip[aria-expanded="true"] {
        border-color: var(--fp3d-accent);
      }
      .heart svg,
      .count svg,
      .badge svg {
        width: 16px;
        height: 16px;
        display: block;
      }
      .heart {
        color: var(--fp3d-accent);
      }
      .count {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 1px 7px 1px 5px;
        border-radius: 999px;
        font-variant-numeric: tabular-nums;
        color: #fff;
      }
      .count svg {
        width: 13px;
        height: 13px;
      }
      .count.ok {
        background: #2fa86a;
        padding: 1px 7px;
      }
      .h-unavailable {
        --h: #ff5c6c;
      }
      .h-battery {
        --h: #ffb02e;
      }
      .h-update,
      .h-updating {
        --h: #4da3ff;
      }
      .count.h-unavailable,
      .count.h-battery,
      .count.h-update {
        background: var(--h);
      }
      .count.h-battery {
        color: #2a1a00;
      }
      .list {
        width: 340px;
        max-width: 100%;
        max-height: min(360px, 55vh);
        overflow-y: auto;
        overscroll-behavior: contain;
        border: 1px solid var(--fp3d-line);
        border-radius: var(--fp3d-radius-card, 14px);
        background: var(--fp3d-panel, var(--fp3d-chrome-solid));
        box-shadow: var(--fp3d-shadow);
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 4px 0;
      }
      .line {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 6px 10px;
      }
      .line + .line {
        border-top: 1px solid var(--fp3d-line);
      }
      .badge {
        flex: none;
        display: grid;
        place-items: center;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        color: var(--h);
        background: color-mix(in srgb, var(--h) 18%, transparent);
      }
      .h-updating .badge svg {
        animation: spin 1.4s linear infinite;
      }
      .what {
        flex: 1;
        min-width: 0;
        display: grid;
      }
      .what b,
      .what small {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .what small {
        color: var(--fp3d-muted);
        font-size: 12px;
      }
      .show {
        flex: none;
        min-height: 32px;
        padding: 0 10px;
        border: 1px solid var(--fp3d-line);
        border-radius: var(--fp3d-radius-control, 8px);
        background: none;
        color: var(--fp3d-accent);
        font: inherit;
        font-size: 12px;
        cursor: pointer;
      }
      .gone {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin: 0;
        padding: 8px 10px;
        border-top: 1px solid var(--fp3d-line);
      }
      .none {
        margin: 0;
        padding: 12px;
        color: var(--fp3d-muted);
      }
      @media (pointer: coarse) {
        .chip,
        .show {
          min-height: var(--fp3d-touch, 44px);
        }
      }
      @media ${unsafeCSS(PHONE_MEDIA)} {
        .word {
          display: none;
        }
      }
      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .h-updating .badge svg {
          animation: none;
        }
      }
    `,
  ];
}

defineElement("fp3d-health-panel", Fp3dHealthPanel);
