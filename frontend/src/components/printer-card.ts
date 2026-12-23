// A 3D printer's card (#426), made like the 3D view's TV and car cards: the glass and the head the view draws for every
// card (its size, ✕ to hide it on this device; a tap on the printer brings it back). The view
// places this element as one of its glass cards (class fp3d-holo, data-holo: view3d.ts renderPrinterCard). In the house a
// click anywhere on it opens the large view, on a filament slot with that slot's details (#760). Small: the progress with the
// time left and its bar. Open: the job's name and layer, the print preview (the picture of what is printing) with the
// camera's still in its corner, the time printed, when it finishes, the nozzle's, bed's and chamber's temperatures, the filament in
// use and the chamber light. Each row is left out when its entity is missing, unavailable or says nothing. A chunk of
// its own (home-3d-printer-card-<hash>.js), loaded with the first card; drawn in light DOM so the view's glass card
// styles hold. It follows Home Assistant's states itself (the view hands it each new hass and does not redraw for a
// temperature); it draws again only when one of its printer's states changed. Monitoring only.
// The pictures come through Home Assistant's own signed addresses (entity_picture), so no password or key leaves it; a
// picture that fails to load leaves the card. Event: "printer-camera" (in the large view: the camera's still or a slot, in Home Assistant;
// detail its entity).

import { defineElement } from "../define.ts";
import { html, LitElement, nothing, type PropertyValues } from "lit";
import { translate, type I18nKey } from "../i18n.ts";
import type { PrinterCardInfo } from "../printer.ts";
import { amsUnits, type AmsSlot, type AmsUnit } from "../printer-ams.ts";
import { durationShort, entityPicture, printerDetails, progressShare } from "../printer-live.ts";
import { formatTime, timeStyleOf } from "../time-text.ts";
import type { HomeAssistant } from "../types.ts";

/** How often the camera's still is fetched again, and the times are read again, while the card shows (ms). */
const CAMERA_STILL_MS = 10000;

/** The address of a picture fetched anew (`n` > 0): Home Assistant serves a camera's still at every request. */
export function freshPicture(url: string, n: number): string {
  return n > 0 ? `${url}${url.includes("?") ? "&" : "?"}_=${n}` : url;
}

const STYLE = html`<style>
  fp3d-printer-card.fp3d-holo[hidden] { display: none; }
  fp3d-printer-card .fp3d-holo-car-main b.paused { color: #ffb833 !important; }
  fp3d-printer-card .fp3d-holo-car-bar i { transition: width 0.7s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.4s ease; }
  fp3d-printer-card .p-track { display: grid; gap: 2px; margin-top: 7px; min-width: 0; }
  fp3d-printer-card .p-track b { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  fp3d-printer-card .p-track span { font-size: 11px; opacity: 0.8; }
  fp3d-printer-card .p-pics { position: relative; margin-top: 7px; }
  fp3d-printer-card figure { min-width: 0; margin: 0; }
  fp3d-printer-card figure.p-inset { position: absolute; right: 5px; top: 5px; width: 40%; }
  fp3d-printer-card figure.p-inset .p-pic { border-color: rgba(160, 240, 255, 0.6); box-shadow: 0 2px 10px rgba(0, 0, 0, 0.5); }
  fp3d-printer-card figure.p-inset figcaption { position: absolute; left: 4px; bottom: 3px; margin: 0; font-size: 8px; text-shadow: 0 0 3px #000; pointer-events: none; }
  fp3d-printer-card .p-pic { display: block; width: 100%; padding: 0; border: 1px solid rgba(160, 240, 255, 0.3); border-radius: 8px; background: rgba(8, 16, 34, 0.5); overflow: hidden; }
  fp3d-printer-card .p-pic:focus-visible { outline: 2px solid #8ff0ff; outline-offset: 2px; }
  fp3d-printer-card .p-pic img { display: block; width: 100%; height: auto; aspect-ratio: 4 / 3; object-fit: contain; box-shadow: none; border-radius: 0; }
  fp3d-printer-card figcaption { margin-top: 2px; font-size: 10px; letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.85; }
  fp3d-printer-card .fp3d-holo-plants { margin: 7px 0 0; }
  fp3d-printer-card .p-swatch { display: inline-block; width: 9px; height: 9px; margin-right: 4px; border-radius: 50%; border: 1px solid rgba(255, 255, 255, 0.6); vertical-align: -1px; }
  fp3d-printer-card[zoom] figure.p-inset { width: 32%; }
  fp3d-printer-card[zoom] .p-track b { white-space: normal; overflow-wrap: anywhere; }
  fp3d-printer-card .p-ams { margin-top: 8px; min-width: 0; }
  fp3d-printer-card .p-ams-h { display: flex; justify-content: space-between; gap: 8px; font-size: 10px; letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.85; }
  fp3d-printer-card .p-ams-h span:last-child { text-transform: none; letter-spacing: 0; white-space: nowrap; }
  fp3d-printer-card .p-slots { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; margin-top: 4px; }
  fp3d-printer-card .p-slot { display: grid; justify-items: center; gap: 2px; min-width: 0; min-height: 44px; padding: 5px 2px 4px; box-sizing: border-box; border: 1px solid rgba(160, 240, 255, 0.22); border-radius: 8px; background: rgba(8, 16, 34, 0.4); color: inherit; font: inherit; font-size: 10px; line-height: 1.2; transition: border-color 0.2s ease, background-color 0.2s ease; }
  fp3d-printer-card button { cursor: pointer; }
  /* the details of every slot lie on one another, one of them shown: the card keeps its size whichever is chosen */
  fp3d-printer-card .p-slot-ds { display: grid; }
  fp3d-printer-card .p-slot-ds > * { grid-area: 1 / 1; }
  fp3d-printer-card .p-slot-d.off { visibility: hidden; }
  fp3d-printer-card .p-slot[aria-pressed="true"] { background: rgba(60, 130, 190, 0.35); border-color: rgba(160, 240, 255, 0.7); }
  fp3d-printer-card .p-slot.now { border-color: #4dff80; }
  fp3d-printer-card .p-slot:focus-visible { outline: 2px solid #8ff0ff; outline-offset: 2px; }
  fp3d-printer-card .p-slot span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  fp3d-printer-card .p-reel { position: relative; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; border: 1.5px solid rgba(255, 255, 255, 0.75); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.45); box-sizing: border-box; }
  fp3d-printer-card .p-reel i { display: grid; place-items: center; width: 12px; height: 12px; border-radius: 50%; background: #0b1626; color: #fff; font-size: 8px; font-style: normal; font-weight: 700; }
  fp3d-printer-card .p-reel.empty { border-style: dashed; border-color: rgba(160, 240, 255, 0.5); box-shadow: none; }
  fp3d-printer-card .p-reel.empty i { background: none; }
  fp3d-printer-card .p-slot-d { margin-top: 6px; padding: 6px 8px; border-radius: 8px; background: rgba(8, 16, 34, 0.5); font-size: 11px; }
  fp3d-printer-card .p-slot-d > b { display: block; font-size: 12px; overflow-wrap: anywhere; }
  fp3d-printer-card .p-slot-d .fp3d-holo-plants { margin-top: 4px; }
  fp3d-printer-card .p-open { margin-top: 6px; min-height: 32px; padding: 4px 10px; border: 1px solid rgba(160, 240, 255, 0.4); border-radius: 8px; background: none; color: inherit; font: inherit; cursor: pointer; }
  .fp3d-printer-phase-paused { color: #ffb833; }
  .fp3d-printer-phase-error { color: #ff6a5a; }
  .fp3d-printer-phase-idle, .fp3d-printer-phase-offline, .fp3d-printer-phase-finished { color: #aee9ff; }
  @media (prefers-reduced-motion: reduce) { fp3d-printer-card .fp3d-holo-car-bar i { transition: none; } }
</style>`;

/** A reel's face: its colour, or equal slices of a multi-colour filament's. */
export function reelPaint(colors: readonly string[]): string {
  if (!colors.length) return "repeating-linear-gradient(45deg, #5b6470 0 3px, #39414f 3px 6px)";
  if (colors.length === 1) return colors[0];
  const step = 360 / colors.length;
  return `conic-gradient(${colors.map((c, i) => `${c} ${Math.round(i * step)}deg ${Math.round((i + 1) * step)}deg`).join(", ")})`;
}

export class Fp3dPrinterCard extends LitElement {
  static properties = {
    hass: { attribute: false },
    info: { attribute: false },
    name: { attribute: false },
    open: { type: Boolean },
    zoom: { type: Boolean, reflect: true },
    head: { attribute: false },
    slotId: { attribute: false },
    _tick: { state: true },
    _failed: { state: true },
    _slot: { state: true },
  };
  declare hass: HomeAssistant | undefined;
  declare info: PrinterCardInfo | null;
  declare name: string;
  /** Unfolded: every row; folded: the progress and its bar only. */
  declare open: boolean;
  /** Drawn in the zoom view (#541): the pictures larger. */
  declare zoom: boolean;
  private declare _tick: number;
  /** Picture addresses that failed to load (left out until their address changes). */
  private declare _failed: ReadonlySet<string>;
  /** The head with the card's own buttons, as the 3D view draws it for every card. */
  declare head: ((sign: string, live: unknown) => unknown) | null;
  /** The slot the large view opens with: the one that was clicked in the house. */
  declare slotId: string | null;
  /** The filament slot chosen in the large view (its entity). */
  private declare _slot: string | null;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    super();
    this.info = null;
    this._slot = null;
    this.name = "";
    this.head = null;
    this.slotId = null;
    this.open = true;
    this.zoom = false;
    this._tick = 0;
    this._failed = new Set();
  }

  /** Light DOM: the rows take the 3D view's glass card styles. */
  protected createRenderRoot() {
    return this;
  }

  connectedCallback(): void {
    super.connectedCallback();
    // the camera's still follows the camera and the times count down while the card shows; a hidden page does nothing
    this.timer = setInterval(() => {
      if (document.visibilityState === "visible" && !this.closest("[hidden]")) this._tick++;
    }, CAMERA_STILL_MS);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this.timer);
  }

  /** A new hass draws again only when one of the printer's own states changed (several updates a second elsewhere). */
  protected shouldUpdate(changed: PropertyValues<this>): boolean {
    if (changed.size !== 1 || !changed.has("hass")) return true;
    const old = changed.get("hass") as HomeAssistant | undefined;
    const ids = [...Object.values(this.info?.entities ?? {}), ...(this.info?.ams ?? [])];
    return !old || ids.some((id) => id && old.states[id] !== this.hass?.states[id]);
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private failed(url: string): void {
    this._failed = new Set([...this._failed, url]);
  }

  private openIn(entity: string): void {
    this.dispatchEvent(new CustomEvent("printer-camera", { detail: entity, bubbles: true, composed: true }));
  }

  /** A picture; in the large view the camera's still opens the camera in Home Assistant. */
  private pic(label: string, url: string, base = url, entity = "") {
    const img = html`<img class="fp3d-holo-cover" src=${url} alt=${label} @error=${() => this.failed(base)} />`;
    return this.zoom && entity ? html`<button type="button" class="p-pic" title=${label} aria-label=${label} @click=${() => this.openIn(entity)}>${img}</button>` : html`<div class="p-pic">${img}</div>`;
  }

  /** A filament unit (#659): its name, humidity and temperature, a reel per slot and the details of the opened one. */
  private renderUnit(u: AmsUnit) {
    const read = (id: string | null) => {
      const st = id ? this.hass!.states[id] : undefined;
      return st && st.state !== "unavailable" && st.state !== "unknown" ? st : undefined;
    };
    const unitText = (id: string | null) => {
      const st = read(id);
      if (!st) return "";
      const n = Number(st.state);
      return `${Number.isFinite(n) ? Math.round(n) : st.state} ${String(st.attributes.unit_of_measurement ?? "")}`.trim();
    };
    const damp = unitText(u.humidity) || (read(u.humidityIndex) ? `${read(u.humidityIndex)!.state} / 5` : "");
    const dries = read(u.drying)?.state === "on";
    const left = dries ? unitText(u.dryingLeft) : "";
    const facts = [damp ? `💧 ${damp}` : "", unitText(u.temperature), dries ? `${this.t("ams_drying")}${left ? ` ${left}` : ""}` : ""].filter(Boolean).join(" · ");
    return html`<div class="p-ams">
      <div class="p-ams-h"><span>${u.external ? this.t("ams_external") : `${this.t("ams_unit", { n: u.number })}${!u.model || /^ams$/i.test(u.model) ? "" : ` · ${u.model}`}`}</span><span>${facts}</span></div>
      <div class="p-slots">${u.slots.map((s) => this.renderSlot(s, !!u.external && u.slots.length === 1))}</div>
    </div>`;
  }

  /** The slot whose details the large view shows: the one tapped, else the one in use, else the first. */
  private shownSlot(): string | null {
    const slots = this.units.flatMap((u) => u.slots);
    return (slots.find((s) => s.id === (this._slot ?? this.slotId)) ?? slots.find((s) => s.active) ?? slots[0])?.id ?? null;
  }

  private units: AmsUnit[] = [];

  private renderSlot(s: AmsSlot, alone = false) {
    const what = s.state === "offline" ? this.t("printer_offline") : s.state === "empty" ? this.t("ams_empty") : s.type || s.name || this.t("ams_unknown");
    const label = [alone ? this.t("ams_external") : this.t("ams_slot", { n: s.number }), s.state === "loaded" ? s.name || what : what, s.remain !== null ? `${s.remain} %` : "", s.active ? this.t("ams_active") : ""].filter(Boolean).join(", ");
    const body = html`<span class="p-reel ${s.state === "loaded" ? "" : "empty"}" style=${s.state === "loaded" ? `background:${reelPaint(s.colors)}` : ""}>${alone ? nothing : html`<i>${s.number}</i>`}</span>
      <span>${what}</span>${s.remain !== null ? html`<span>${s.remain} %</span>` : nothing}`;
    // in the house a slot is a part of the card: the click opens it large, with this slot's details (view-cards.ts)
    return this.zoom
      ? html`<button type="button" class="p-slot ${s.active ? "now" : ""}" title=${label} aria-label=${label} aria-pressed=${this.shownSlot() === s.id ? "true" : "false"} @click=${() => (this._slot = s.id)}>${body}</button>`
      : html`<div class="p-slot ${s.active ? "now" : ""}" data-slot=${s.id} role="img" aria-label=${label} title=${label}>${body}</div>`;
  }

  private renderSlotDetails(s: AmsSlot, alone = false) {
    const gone = s.state === "offline" ? this.t("printer_offline") : s.state === "empty" ? this.t("ams_empty") : null;
    const rows: [I18nKey, unknown][] = gone
      ? []
      : [
          ["ams_left", s.remain === null && s.grams === null ? this.t("ams_no_amount") : [s.remain !== null ? `${s.remain} %` : "", s.grams !== null ? `${s.grams} g` : ""].filter(Boolean).join(" · ")],
          ["ams_colour", s.colors.length || s.colorName ? html`${s.colors.map((c) => html`<i class="p-swatch" style="background:${c}"></i>`)}${s.colorName || s.colors.map((c) => c.toUpperCase()).join(", ")}` : null],
          ["printer_nozzle", s.nozzle ? `${s.nozzle[0]}–${s.nozzle[1]} °C` : null],
          ["ams_dry", s.dry ? `${s.dry.temp} °C · ${s.dry.hours} h` : null],
          ["ams_k", s.k !== null ? String(Math.round(s.k * 1000) / 1000) : null],
          ["ams_diameter", s.diameter !== null ? `${s.diameter} mm` : null],
        ];
    return html`<div class="p-slot-d ${s.id === this.shownSlot() ? "" : "off"}">
      <b>${alone ? this.t("ams_external") : this.t("ams_slot", { n: s.number })} · ${gone ?? (s.name || s.type || this.t("ams_unknown"))}</b>
      ${s.active || s.loaded ? html`<span>● ${this.t(s.active ? "ams_active" : "ams_loaded")}</span>` : nothing}
      ${rows.length ? html`<div class="fp3d-holo-plants">${rows.filter(([, v]) => v !== null).map(([k, v]) => html`<span>${this.t(k)}</span><b>${v}</b>`)}</div>` : nothing}
      <button type="button" class="p-open" @click=${() => this.openIn(s.id)}>${this.t("ams_open")}</button>
    </div>`;
  }

  protected render() {
    const p = this.info;
    const hass = this.hass;
    if (!p || !hass) return nothing;
    const e = p.entities;
    const busy = p.phase === "printing" || p.phase === "paused";
    const share = busy && e.progress ? progressShare(hass.states[e.progress]) : null;
    const pct = share === null ? null : Math.round(share * 100);
    const d = printerDetails(hass, e, p.phase);
    const style = timeStyleOf(hass);
    const at = (ms: number) => {
      const day = new Date(ms).toDateString() !== new Date().toDateString();
      return `${day ? `${new Date(ms).toLocaleDateString(hass.language, { weekday: "short" })} ` : ""}${formatTime(ms, style)}`;
    };
    const col = p.phase === "paused" ? "#ffb833" : "#4dff80";
    const left = d.remaining !== null ? `${this.t("printer_remaining")} ${durationShort(d.remaining)}` : "";
    const camUrl = e.camera ? entityPicture(hass.states[e.camera]) : null;
    const picUrl = e.picture ? entityPicture(hass.states[e.picture]) : null;
    const cam = camUrl && !this._failed.has(camUrl) ? camUrl : null;
    const pic = picUrl && !this._failed.has(picUrl) ? picUrl : null;
    const lightSt = e.light ? hass.states[e.light] : undefined;
    const light = lightSt && lightSt.state !== "unavailable" && lightSt.state !== "unknown" ? lightSt.state === "on" : null;
    const temp = (v: { value: number; unit: string } | null) => (v ? `${Math.round(v.value)} ${v.unit}` : null);
    const units = (this.units = amsUnits(hass, p.linked, p.binds));
    const rows: [I18nKey, unknown][] = [
      ["printer_elapsed", d.elapsed !== null ? durationShort(d.elapsed) : null],
      ["printer_finish", d.finishAt !== null ? at(d.finishAt) : null],
      ["printer_nozzle", temp(d.nozzle)],
      ["printer_bed", temp(d.bed)],
      ["printer_chamber_temp", temp(d.chamber)],
      // each slot says its filament itself
      ["printer_filament", d.filament && !units.some((u) => u.slots.some((s) => s.active)) ? html`${d.filament.color ? html`<i class="p-swatch" style="background:${d.filament.color}"></i>` : nothing}${d.filament.name || d.filament.color}` : null],
      ["printer_light", light === null ? null : this.t(light ? "state_on" : "state_off")],
    ];
    const shown = rows.filter(([, v]) => v !== null);
    const layer = d.layer !== null ? `${this.t("printer_layer")} ${d.layer}${d.layers !== null ? ` / ${d.layers}` : ""}` : "";
    return html`${STYLE}<div class="fp3d-holo-sheen"></div>
      <div class="fp3d-holo-scan"></div>
      <div class="fp3d-holo-body">
      ${this.head?.(p.unit ? "🧵" : "🖨", html`<span class="fp3d-holo-live fp3d-printer-phase-${p.phase}">${busy ? "● " : ""}${p.status || this.t("printer_no_status")}</span>`)}
      ${busy
        ? html`<div class="fp3d-holo-car-main">
              <b class=${p.phase} style="color:${col}">${pct !== null ? `${pct} %` : "–"}</b><span>${left}</span>
            </div>
            ${pct !== null
              ? html`<div class="fp3d-holo-car-bar" role="progressbar" aria-label=${this.t("printer_progress")} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${pct}>
                  <i style="width:${Math.max(2, Math.min(100, pct))}%;background:${col}"></i>
                </div>`
              : nothing}`
        : nothing}
      ${this.open
        ? html`${d.job || layer ? html`<div class="p-track">${d.job ? html`<b title=${d.job}>${d.job}</b>` : nothing}${layer ? html`<span>${layer}</span>` : nothing}</div>` : nothing}
          ${pic || cam
            ? html`<div class="p-pics">
                ${pic ? html`<figure>${this.pic(this.t("printer_picture"), pic)}<figcaption>${this.t("printer_picture")}</figcaption></figure>` : nothing}
                ${cam ? html`<figure class=${pic ? "p-inset" : ""}>${this.pic(this.t(this.zoom ? "printer_camera_open" : "printer_camera"), freshPicture(cam, this._tick), cam, e.camera!)}<figcaption>● ${this.t("printer_camera")}</figcaption></figure>` : nothing}
              </div>`
            : nothing}
          ${shown.length ? html`<div class="fp3d-holo-plants">${shown.map(([k, v]) => html`<span>${this.t(k)}</span><b>${v}</b>`)}</div>` : nothing}
          ${units.map((u) => this.renderUnit(u))}
          ${this.zoom ? html`<div class="p-slot-ds">${units.map((u) => u.slots.map((s) => this.renderSlotDetails(s, !!u.external && u.slots.length === 1)))}</div>` : nothing}`
        : nothing}
      </div>`;
  }
}

defineElement("fp3d-printer-card", Fp3dPrinterCard);
