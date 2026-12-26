// Irrigation zones (#636): the layer and its button and list on the 3D view and the 2D plan. A chunk of its own, loaded
// by the 3D view only for a plan with zones (settings.irrigation): a wall tablet without zones carries none of it. It
// brings the drawing (irrigation-draw.ts) and the rules (irrigation.ts).
//
// The layer reads the zones' own entities only (the valve or switch, the moisture and next-run sensors): a change of one
// of them works out the zone's look again and hands it to the drawing. The list shows each zone with its state, its
// moisture, the last and the next run, and Run and Stop (the valve or switch itself; a run for a set time where the
// integration has a service for it).

import { defineElement } from "../define.ts";
import { css, html, LitElement, nothing, unsafeCSS } from "lit";
import { entityName } from "../devices.ts";
import { callServiceSafe } from "../failure.ts";
import { translate, type I18nKey } from "../i18n.ts";
import type { Building, IrrigationZone } from "../model.ts";
import { PHONE_MEDIA } from "../phone.ts";
import { tokens } from "../styles.ts";
import { formatDateTime, formatTime, timeStyleOf } from "../time-text.ts";
import type { HomeAssistant } from "../types.ts";
import { controlOf, lastRun, LOOK_TINT, MAX_RUN_MINUTES, moistureOf, nextRun, runsTimed, sibling, startCall, stopCall, wateringOf, zoneHeads, zoneLook, zoneShape, type Band, type Head, type Watering, type ZoneLook, type ZoneShape } from "../irrigation.ts";
import { IrrigationDraw, type DrawZone, type IrrigationLib } from "../irrigation-draw.ts";

export interface IrrigationContext {
  /** three.js for the 3D view; null on the 2D plan. */
  lib: IrrigationLib | null;
  viewer: unknown;
  building: Building;
  hass: HomeAssistant | undefined;
  /** The list has news (a zone started, stopped, got wetter). */
  changed: () => void;
}

/** A zone as the list shows it. */
export interface ZoneRow {
  zone: IrrigationZone;
  name: string;
  shape: ZoneShape | null;
  heads: Head[];
  watering: Watering;
  moisture: { value: number | null; band: Band } | null;
  look: ZoneLook;
  /** The entities whose states make this row (any change of one is news). */
  ids: string[];
}

const DEFAULT_RUN = 10;

export class IrrigationLayer {
  rows: ZoneRow[] = [];
  private building: Building;
  private hass: HomeAssistant | undefined;
  private draw: IrrigationDraw;
  private readonly changed: () => void;
  private seen: unknown[] = [];
  private sig = "";
  private gone = false;

  constructor(ctx: IrrigationContext) {
    this.building = ctx.building;
    this.hass = ctx.hass;
    this.changed = ctx.changed;
    this.draw = new IrrigationDraw(ctx.lib, ctx.viewer, matchMedia("(prefers-reduced-motion: reduce)").matches);
    this.build();
  }

  /** A new plan: zones whose outline or heads changed are drawn anew. */
  update(b: Building): void {
    this.building = b;
    this.build();
  }

  /** New states: only a change of a zone's own entities does any work. */
  setHass(hass: HomeAssistant | undefined): void {
    const reg = hass?.entities !== this.hass?.entities;
    this.hass = hass;
    if (reg) this.sig = "";
    if (reg) this.build();
    else this.read(false);
  }

  /** The 3D view rebuilt its floors: the drawings move to the new floor groups. */
  check(): void {
    if (this.draw.stale()) this.read(true, true);
  }

  private build(): void {
    if (this.gone) return;
    const b = this.building;
    const zones = b.settings.irrigation?.zones ?? [];
    const sig = JSON.stringify([zones, zones.map((z) => b.floors.find((f) => f.id === z.floor_id)?.outdoor.find((a) => a.id === z.area)?.points ?? null), b.floors.map((f) => f.furniture.filter((x) => /sprinkler/i.test(x.type)).map((x) => [x.id, x.x, x.z, x.rotation, x.binds?.water ?? null, x.entity ?? null]))]);
    if (sig === this.sig) return this.read(false);
    this.sig = sig;
    this.read(true);
  }

  /** Works the rows out again; `force` also when no state changed (a new plan), `redraw` draws every zone anew. */
  private read(force: boolean, redraw = false): void {
    const hass = this.hass;
    if (this.gone) return;
    const b = this.building;
    const settings = b.settings.irrigation ?? null;
    const zones = settings?.zones ?? [];
    if (!force && hass) {
      const ids = this.rows.flatMap((r) => r.ids);
      let same = ids.length === this.seen.length;
      for (let i = 0; same && i < ids.length; i++) if (hass.states[ids[i]] !== this.seen[i]) same = false;
      if (same) return;
    }
    this.rows = zones.map((zone) => {
      const shape = zoneShape(b, zone);
      const area = shape?.area?.name?.trim();
      const watering = hass ? wateringOf(hass.states[zone.entity]) : "unknown";
      const moisture = hass ? moistureOf(hass, settings, zone) : null;
      const next = hass && !zone.next_run ? sibling(hass, zone.entity, ["sensor"], (id) => /next_(cycle|run)/.test(id)) : null;
      const ids = [zone.entity, zone.moisture, zone.next_run, next].filter((x): x is string => !!x);
      return {
        zone,
        name: zone.name?.trim() || area || (hass ? entityName(hass, zone.entity) : zone.entity),
        shape,
        heads: shape ? zoneHeads(shape, zone) : [],
        watering,
        moisture,
        look: zoneLook(watering, moisture),
        ids,
      };
    });
    this.seen = hass ? this.rows.flatMap((r) => r.ids.map((id) => hass.states[id])) : [];
    const draw: DrawZone[] = [];
    for (const r of this.rows) if (r.shape) draw.push({ id: r.zone.id, shape: r.shape, heads: r.heads, look: r.look });
    this.draw.set(draw, redraw);
    this.changed();
  }

  /** Runs a zone (for `minutes` where the integration can) or stops it. */
  run(row: ZoneRow, on: boolean, minutes: number | null, failed: (error: string) => string): void {
    const hass = this.hass;
    if (!hass) return;
    const call = on ? startCall(hass, row.zone, minutes) : stopCall(hass, row.zone);
    if (call) callServiceSafe(hass, call.domain, call.service, call.data, failed);
  }

  dispose(): void {
    this.gone = true;
    this.draw.dispose();
  }
}

/** Starts the layer (the 3D view calls this once the chunk is there). */
export const startIrrigation = (ctx: IrrigationContext): IrrigationLayer => new IrrigationLayer(ctx);

const LOOK_WORD: Record<ZoneLook, I18nKey> = { watering: "irr_watering", dry: "irr_dry", wet: "irr_wet", ok: "irr_ok", idle: "irr_idle", unknown: "irr_unknown" };
const css3 = (rgb: [number, number, number]) => `rgb(${rgb.map((c) => Math.round(c * 255)).join(",")})`;
const DROP = html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c3.5 4.6 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6.4 6-11Z" /><path d="M9.2 14.5a2.8 2.8 0 0 0 2.8 2.8" /></svg>`;

export class Fp3dIrrigationPanel extends LitElement {
  static properties = {
    hass: { attribute: false },
    layer: { attribute: false },
    tick: { attribute: false },
    open: { type: Boolean, reflect: true },
    /** How many buttons of other layers stand below this one at the same corner. */
    stack: { type: Number },
  };

  declare hass: HomeAssistant | undefined;
  declare layer: IrrigationLayer | null;
  declare tick: number;
  declare open: boolean;
  declare stack: number;
  /** Minutes chosen per zone (this device only; a zone's set duration is the start). */
  private minutes = new Map<string, number>();

  constructor() {
    super();
    this.layer = null;
    this.tick = 0;
    this.open = false;
    this.stack = 0;
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private fire(type: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  /** A time: of day when today, else with its date. */
  private when(at: number): string {
    const style = timeStyleOf(this.hass);
    return new Date(at).toDateString() === new Date().toDateString() ? formatTime(at, style) : formatDateTime(at, style);
  }

  private renderRow(r: ZoneRow) {
    const hass = this.hass!;
    const now = Date.now();
    const next = nextRun(hass, r.zone, now);
    const last = lastRun(hass, r.zone);
    const timed = runsTimed(hass, r.zone);
    const control = controlOf(hass, r.zone);
    const mins = this.minutes.get(r.zone.id) ?? r.zone.duration ?? DEFAULT_RUN;
    const state = [this.t(LOOK_WORD[r.watering === "on" ? "watering" : r.moisture ? r.moisture.band : r.watering === "unknown" ? "unknown" : "idle"]), r.moisture?.value != null ? this.t("irr_moisture", { value: Math.round(r.moisture.value) }) : ""];
    const times = [last ? this.t(last.running ? "irr_since" : "irr_last", { time: this.when(last.at) }) : "", next ? this.t("irr_next", { time: this.when(next) }) : ""].filter(Boolean);
    const failed = (error: string) => this.t("service_failed", { error });
    return html`<li class="line">
      <span class="dot" style=${`--c:${css3(LOOK_TINT[r.look].rgb)}`} aria-hidden="true"></span>
      <span class="what"
        ><b>${r.name}</b><small>${state.filter(Boolean).join(" · ")}</small>${times.length ? html`<small>${times.join(" · ")}</small>` : nothing}${r.shape ? nothing : html`<small class="warn">${this.t("irr_no_shape")}</small>`}</span
      >
      ${!control
        ? html`<small class="none-ctl">${this.t("irr_no_control")}</small>`
        : r.watering === "on"
          ? html`<button type="button" class="act stop" aria-label=${`${this.t("irr_stop")}: ${r.name}`} @click=${() => this.layer?.run(r, false, null, failed)}>${this.t("irr_stop")}</button>`
          : html`${timed
                ? html`<label class="mins" title=${this.t("irr_minutes")}
                    ><input
                      type="number"
                      min="1"
                      max=${MAX_RUN_MINUTES}
                      step="1"
                      inputmode="numeric"
                      .value=${String(mins)}
                      aria-label=${`${this.t("irr_minutes")}: ${r.name}`}
                      @change=${(e: Event) => {
                        const v = Math.round(Number((e.target as HTMLInputElement).value));
                        if (v >= 1 && v <= MAX_RUN_MINUTES) this.minutes.set(r.zone.id, v);
                        this.requestUpdate();
                      }}
                    /><span aria-hidden="true">${this.t("irr_min")}</span></label
                  >`
                : nothing}
              <button type="button" class="act" aria-label=${`${this.t("irr_run")}: ${r.name}`} ?disabled=${r.watering === "unknown"} @click=${() => this.layer?.run(r, true, timed ? mins : null, failed)}>${this.t("irr_run")}</button>`}
    </li>`;
  }

  protected render() {
    const rows = this.layer?.rows ?? [];
    if (!this.hass || !this.layer || !rows.length) return nothing;
    const on = rows.filter((r) => r.watering === "on").length;
    const dry = rows.filter((r) => r.look === "dry").length;
    const label = [this.t("irr_title"), on ? this.t("irr_n_watering", { n: on }) : "", dry ? this.t("irr_n_dry", { n: dry }) : ""].filter(Boolean).join(", ");
    return html`<div class="dock" style=${`--stack:${this.stack}`}>
      <button type="button" class=${`chip${on ? " on" : ""}`} aria-expanded=${this.open ? "true" : "false"} aria-controls="irrigation-list" aria-label=${label} @click=${() => this.fire("irrigation-open", !this.open)}>
        <span class="icon" aria-hidden="true">${DROP}</span>
        <span class="word">${this.t("irr_short")}</span>
        ${on ? html`<span class="count on">${this.t("irr_n_watering", { n: on })}</span>` : nothing} ${dry ? html`<span class="count dry">${this.t("irr_n_dry", { n: dry })}</span>` : nothing}
      </button>
      ${this.open
        ? html`<div class="list" id="irrigation-list" role="region" aria-label=${this.t("irr_title")}>
            <ul>
              ${rows.map((r) => this.renderRow(r))}
            </ul>
          </div>`
        : nothing}
    </div>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        position: absolute;
        inset: 0;
        z-index: 6;
        pointer-events: none;
        font: 500 13px var(--fp3d-font);
        color: var(--fp3d-text);
      }
      .dock {
        position: absolute;
        /* over the panel's picture view-places.ts gives it a free corner */
        inset: var(--dock, auto 12px calc(12px + var(--stack, 0) * 46px + var(--fp3d-bottom-inset, 0px)) auto);
        display: flex;
        flex-direction: var(--dock-way, column-reverse);
        align-items: var(--dock-side, flex-end);
        gap: 6px;
        max-width: min(380px, calc(100% - 24px));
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
      .chip.on {
        border-color: #4dadff;
        box-shadow: var(--fp3d-shadow), 0 0 14px rgba(77, 173, 255, 0.35);
      }
      .icon svg {
        width: 16px;
        height: 16px;
        display: block;
        color: #4dadff;
      }
      .count {
        padding: 1px 7px;
        border-radius: 999px;
        font-variant-numeric: tabular-nums;
        background: color-mix(in srgb, var(--fp3d-text) 12%, transparent);
      }
      .count.on {
        background: color-mix(in srgb, #4dadff 35%, transparent);
      }
      .count.dry {
        background: color-mix(in srgb, #f29e33 38%, transparent);
      }
      .list {
        width: 380px;
        max-width: 100%;
        max-height: min(440px, 60vh);
        overflow-y: auto;
        overscroll-behavior: contain;
        border: 1px solid var(--fp3d-line);
        border-radius: var(--fp3d-radius-card, 14px);
        background: var(--fp3d-panel, var(--fp3d-chrome-solid));
        box-shadow: var(--fp3d-shadow);
        padding: 4px 0;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .line {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 12px;
      }
      .line + .line {
        border-top: 1px solid var(--fp3d-line);
      }
      .dot {
        flex: none;
        width: 12px;
        height: 12px;
        border-radius: 4px;
        background: color-mix(in srgb, var(--c) 45%, transparent);
        border: 2px solid var(--c);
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
      .what small,
      .none-ctl {
        color: var(--fp3d-muted);
        font-size: 12px;
      }
      .warn {
        color: #ff8a94 !important;
      }
      .mins {
        flex: none;
        display: inline-flex;
        align-items: center;
        gap: 3px;
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .mins input {
        width: 3.6em;
        min-height: 30px;
        padding: 0 4px;
        border: 1px solid var(--fp3d-line);
        border-radius: var(--fp3d-radius-control, 8px);
        background: none;
        color: var(--fp3d-text);
        font: inherit;
        text-align: right;
      }
      .act {
        flex: none;
        min-height: 32px;
        min-width: 56px;
        padding: 0 10px;
        border: 1px solid var(--fp3d-line);
        border-radius: var(--fp3d-radius-control, 8px);
        background: none;
        color: var(--fp3d-accent);
        font: inherit;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .act.stop {
        border-color: #4dadff;
        color: #4dadff;
      }
      .act[disabled] {
        opacity: 0.5;
        cursor: default;
      }
      @media (pointer: coarse) {
        .chip,
        .act,
        .mins input {
          min-height: var(--fp3d-touch, 44px);
        }
      }
      @media ${unsafeCSS(PHONE_MEDIA)} {
        .word {
          display: none;
        }
      }
    `,
  ];
}

defineElement("fp3d-irrigation-panel", Fp3dIrrigationPanel);
