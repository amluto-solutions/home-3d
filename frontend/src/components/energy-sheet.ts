// The power of the house in words (#810): one sentence, the house, the grid, the battery and the sun as equal numbers,
// then what uses power now. It opens from the energy values of the first screen; a chunk of its own.
//
//   <h3d-energy-sheet .hass .building .summary .consumers .today .over>
//     sheet-close   energy-user (entity)   energy-today: the solar card with the day's curve and money

import { css, html, LitElement, nothing, unsafeCSS } from "lit";
import { defineElement } from "../define.ts";
import { unreadWord } from "../board-names.ts";
import { unreadOf, type Consumer, type EnergySummary } from "../energy.ts";
import type { MeterToday } from "../energy-meters.ts";
import type { DashboardDevice } from "../energy-names.ts";
import { costTile, fetchCostsToday, meterCost, type EnergyInfo, type RatePrefs } from "../energy-rates.ts";
import { tone } from "../flow-colors.ts";
import { formatPower } from "../format-power.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { batteryNow, batteryWord, powerSentence, powerUsers, type PowerKnown } from "../power-users.ts";
import type { Building } from "../model.ts";
import type { SourceMix } from "../power-tree.ts";
import { frameCss, frameHead, SheetFrame } from "../sheet-frame.ts";
import { tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";

const SOURCES = ["solar", "battery", "grid"] as const;
const BOLT = html`<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>`;

export class Fp3dEnergySheet extends LitElement {
  static properties = {
    hass: { attribute: false },
    summary: { attribute: false },
    building: { attribute: false },
    consumers: { attribute: false },
    known: { attribute: false },
    meters: { attribute: false },
    today: { attribute: false },
    flow: { attribute: false },
    over: { attribute: false },
    _named: { state: true },
    _costs: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare summary: EnergySummary | null;
  declare building: Building | null;
  /** What uses power in the plan (energy.ts findConsumers and the items' sensors). */
  declare consumers: readonly Consumer[];
  /** The exact readings that the cables count with (power-balance.ts); without them the summary is all. */
  declare known: (PowerKnown & { summary: EnergySummary }) | null;
  /** Gas and water today (public #9): beside the electricity, never in its sums. */
  declare meters: readonly MeterToday[];
  /** There is a card with the day's numbers. */
  declare today: boolean;
  /** The way of the power through the house is not on the picture now (#871). */
  declare flow: boolean;
  /** What stands over the picture (sheet-frame.ts). */
  declare over: (() => Iterable<Element | null | undefined>) | null;

  /** The devices of Home Assistant's Energy dashboard: their names (#854). */
  private declare _named: readonly DashboardDevice[] | null;
  /** What gas and water cost today, where Home Assistant knows a price. */
  private declare _costs: Partial<Record<MeterToday["kind"], string>>;
  private asked = "";

  constructor() {
    super();
    this.summary = null;
    this.building = null;
    this.consumers = [];
    this.today = this.flow = false;
    this.over = this.known = null;
    this._named = null;
    this.meters = [];
    this._costs = {};
    new SheetFrame(this, () => this.close());
  }

  private close(): void {
    this.dispatchEvent(new CustomEvent("sheet-close"));
  }

  protected firstUpdated(): void {
    this.renderRoot.querySelector<HTMLElement>(".box")?.focus({ preventScroll: true });
    void this.askNames();
  }

  /** A home without an Energy dashboard answers with an error: then the devices' own names stay. */
  private async askNames(): Promise<void> {
    const prefs = await this.hass?.callWS<{ device_consumption?: DashboardDevice[] }>({ type: "energy/get_prefs" }).catch(() => null);
    this._named = prefs?.device_consumption ?? null;
  }

  protected updated(): void {
    void this.askCosts();
  }

  /** Today's cost of each meter, once for the meters that are there. */
  private async askCosts(): Promise<void> {
    const [hass, e] = [this.hass, this.building?.energy];
    const key = this.meters.map((m) => `${m.kind}=${e?.[m.kind]}`).join();
    if (!hass || !e || !key || key === this.asked) return;
    this.asked = key;
    const [prefs, info] = await Promise.all([hass.callWS<RatePrefs>({ type: "energy/get_prefs" }).catch(() => null), hass.callWS<EnergyInfo>({ type: "energy/info" }).catch(() => null)]);
    const costs: typeof this._costs = {};
    for (const { kind } of this.meters) {
      const id = meterCost(prefs, info, kind, e[kind]);
      const got = id ? await fetchCostsToday(hass, { cost_sensors: [id], earning_sensors: [] }) : null;
      if (got) costs[kind] = costTile(hass, got).value;
    }
    if (this.asked === key) this._costs = costs;
  }

  protected render() {
    const hass = this.hass;
    const e = this.summary;
    const b = this.building;
    if (!hass || !e || !b) return nothing;
    const now = powerUsers(hass, b, this.consumers, this.known?.summary ?? e, undefined, this._named, this.known ?? {});
    const battery = batteryNow(e, !!b.energy.consumption);
    const t = (k: I18nKey, v?: Record<string, string | number>) => translate(hass, k, v);
    const watts = (w: number) => formatPower(hass, w);
    const night = (e.solar ?? 0) < 5 && hass.states["sun.sun"]?.state !== "above_horizon";
    const tiles: { label: string; value: string; note: string; cls: string; why?: string }[] = [];
    if (now.house !== null) tiles.push({ cls: "house", label: t("energy_consumption"), value: watts(now.house), note: "" });
    if (e.grid !== null) tiles.push({ cls: "grid", label: t(e.grid < 0 ? "energy_grid_export" : "energy_grid_import"), value: watts(Math.abs(e.grid)), note: "" });
    if (e.soc !== null || battery !== null)
      tiles.push({ cls: "battery", label: t("energy_battery"), value: e.soc !== null ? `${Math.round(e.soc)} %` : watts(Math.abs(battery ?? 0)), note: batteryWord(hass, battery, watts) });
    if (e.solar !== null && !night) tiles.push({ cls: "solar", label: t("energy_solar"), value: watts(e.solar), note: "" });
    for (const u of unreadOf(e)) {
      const had = tiles.find((x) => x.cls === u.source);
      if (had) had.why = unreadWord(hass, u);
      else tiles.push({ cls: u.source, label: t(u.source === "solar" ? "energy_solar" : u.source === "battery" ? "energy_battery" : "holo_grid"), value: "–", note: "", why: unreadWord(hass, u) });
    }
    const most = Math.max(1, ...now.users.map((u) => u.watts), now.others?.watts ?? 0, now.rest ?? 0);
    // the bar is made of the colours of what gives the power, as the cable is
    const paint = (m: SourceMix) => {
      let at = 0;
      return SOURCES.filter((x) => m[x] > 0.005).map((x) => `${tone(x)} ${(at * 100).toFixed(1)}% ${((at += m[x]) * 100).toFixed(1)}%`).join(", ");
    };
    const bar = (w: number, m?: SourceMix) => html`<i class="bar" aria-hidden="true"><i style="width:${Math.max(1.5, (w / most) * 100).toFixed(1)}%${m ? `;background:linear-gradient(90deg, ${paint(m)})` : ""}"></i></i>`;
    return html`<div class="box" role="dialog" tabindex="-1" aria-label=${t("power_title")}>
      ${frameHead({ icon: BOLT, on: true, name: t("power_title"), line: powerSentence(hass, e, battery), close: t("close"), onClose: () => this.close() })}
      <div class="body">
        <dl>${tiles.map((x) => html`<div class=${x.cls}><dt>${x.label}</dt><dd>${x.value}${x.note ? html`<small>${x.note}</small>` : nothing}${x.why ? html`<small class="why">${x.why}</small>` : nothing}</dd></div>`)}</dl>
        ${this.meters.length
          ? html`<dl class="meters">${this.meters.map((m) => html`<div class=${m.kind}><dt>${t(`flow_${m.kind}_today`)}</dt><dd>${m.text}${this._costs[m.kind] ? html`<small>${this._costs[m.kind]}</small>` : nothing}</dd></div>`)}</dl>`
          : nothing}
        ${now.users.length
          ? html`<h3>${t("power_users")}</h3>
              <ul>
                ${now.users.map(
                  (u) => html`<li><button @click=${() => this.dispatchEvent(new CustomEvent("energy-user", { detail: u.id }))}><span class="n">${u.name}${u.room ? html` <small>${u.room}</small>` : nothing}</span><b>${watts(u.watts)}</b>${bar(u.watts, u.mix)}</button></li>`,
                )}
                ${now.others ? html`<li class="rest"><span class="n">${t("power_rest", { n: now.others.n })}</span><b>${watts(now.others.watts)}</b>${bar(now.others.watts, now.others.mix)}</li>` : nothing}
                ${now.rest !== null ? html`<li class="rest"><span class="n">${t("flow_unmeasured")}</span><b>${watts(now.rest)}</b>${bar(now.rest)}</li>` : nothing}
              </ul>`
          : html`<p>${t("power_users_none")}</p>`}
        ${now.car >= 5 ? html`<p class="car"><span>${t("holo_wallbox")}<small>${t("power_apart")}</small></span><b>${watts(now.car)}</b></p>` : nothing}
        ${now.users.length ? html`<p>${t("flow_colors")}</p>` : nothing}
        ${this.flow ? html`<button class="today" @click=${() => this.dispatchEvent(new CustomEvent("energy-flow"))}>${t("flow_show")}</button>` : nothing}
        ${this.today ? html`<button class="today" @click=${() => this.dispatchEvent(new CustomEvent("energy-today"))}>${t("power_today")}</button>` : nothing}
      </div>
    </div>`;
  }

  static styles = [
    tokens,
    frameCss,
    css`
      .body {
        flex: 0 1 auto;
        min-height: 0;
        display: grid;
        gap: 14px;
        overflow: hidden auto;
        overscroll-behavior: contain;
        margin: -4px;
        padding: 4px 4px 12px;
      }
      dl {
        margin: 0;
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }
      dl > div {
        padding: 12px 16px;
        border-radius: 20px;
        background: var(--sheet-key);
      }
      dl > div:only-child,
      dl > div:last-child:nth-child(odd) {
        grid-column: 1 / -1;
      }
      .grid {
        --tone: ${unsafeCSS(tone("grid"))};
      }
      .battery {
        --tone: ${unsafeCSS(tone("battery"))};
      }
      .solar {
        --tone: ${unsafeCSS(tone("solar"))};
      }
      .gas {
        --tone: ${unsafeCSS(tone("gas"))};
      }
      .water {
        --tone: ${unsafeCSS(tone("water"))};
      }
      dt {
        display: flex;
        align-items: center;
        gap: 8px;
        color: var(--fp3d-muted);
        font-size: 0.9375rem;
      }
      /* the colour that the source has in the house */
      dt::before {
        content: "";
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: var(--tone, var(--fp3d-text));
      }
      dd {
        /* the word beside a number goes below it whole: "gives 724 W" is never cut before its unit */
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        column-gap: 8px;
        margin: 2px 0 0;
        font: 700 1.75rem/1.1 var(--fp3d-title-font);
        font-variant-numeric: tabular-nums;
      }
      dd small {
        white-space: nowrap;
        font: 500 0.9375rem var(--fp3d-font);
        color: var(--fp3d-muted);
      }
      dd .why {
        white-space: normal;
      }
      h3 {
        margin: 6px 0 -4px;
        font-size: 1.0625rem;
        font-weight: 650;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
      }
      li button,
      .rest {
        width: 100%;
        min-height: 56px;
        padding: 6px 0;
        box-sizing: border-box;
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: end;
        gap: 6px 12px;
        background: none;
        text-align: left;
      }
      .n {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      small {
        font-size: 0.875rem;
        color: var(--fp3d-muted);
      }
      li b,
      .car b {
        font-weight: 650;
        font-variant-numeric: tabular-nums;
      }
      .bar {
        grid-column: 1 / -1;
        height: 8px;
        border-radius: 4px;
        background: var(--sheet-key);
        overflow: hidden;
      }
      .bar i {
        display: block;
        height: 100%;
        border-radius: 4px;
        background: var(--fp3d-accent);
        transition: width 0.4s ease-out;
      }
      .rest .n {
        color: var(--fp3d-muted);
      }
      .rest .bar i {
        background: var(--fp3d-muted);
      }
      p {
        margin: 0;
        color: var(--fp3d-muted);
      }
      .car {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding-top: 12px;
        border-top: 1px solid var(--fp3d-line);
        color: var(--fp3d-text);
      }
      .car small {
        display: block;
      }
      .today {
        min-height: 56px;
        border-radius: 20px;
        background: var(--sheet-key);
        font-weight: 650;
      }
      @media (prefers-reduced-motion: reduce) {
        .bar i {
          transition: none;
        }
      }
    `,
  ];
}

defineElement("h3d-energy-sheet", Fp3dEnergySheet);
