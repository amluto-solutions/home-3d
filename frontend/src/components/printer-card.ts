// A 3D printer's card (#426), made like the 3D view's TV and car cards: the glass, a head that folds it (the view keeps
// which are folded), ✕ to hide it on this device (a tap on the printer brings it back), ⤢ for the zoom view. The view
// places this element as one of its glass cards (class fp3d-holo, data-holo: view3d.ts renderPrinterCard). Folded: the progress with the
// time left and its bar. Open: the job's name and layer, the print preview (the picture of what is printing) with the
// camera's still in its corner, the time printed, when it finishes, the nozzle's, bed's and chamber's temperatures, the filament in
// use and the chamber light. Each row is left out when its entity is missing, unavailable or says nothing. A chunk of
// its own (home-3d-printer-card-<hash>.js), loaded with the first card; drawn in light DOM so the view's glass card
// styles hold. It follows Home Assistant's states itself (the view hands it each new hass and does not redraw for a
// temperature); it draws again only when one of its printer's states changed. Monitoring only.
// The pictures come through Home Assistant's own signed addresses (entity_picture), so no password or key leaves it; a
// picture that fails to load leaves the card. Events: "printer-fold" (the head), "printer-hide" (✕), "printer-zoom" (⤢
// or the print preview: the card larger, in the zoom view), "printer-camera" (the camera's still: the camera in Home
// Assistant, detail its entity).

import { defineElement } from "../define.ts";
import { html, LitElement, nothing, type PropertyValues } from "lit";
import { translate, type I18nKey } from "../i18n.ts";
import { activateKey } from "../activate-key.ts";
import type { PrinterCardInfo } from "../printer.ts";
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
  fp3d-printer-card .p-pic { display: block; width: 100%; padding: 0; border: 1px solid rgba(160, 240, 255, 0.3); border-radius: 8px; background: rgba(8, 16, 34, 0.5); overflow: hidden; cursor: zoom-in; }
  fp3d-printer-card .p-pic:focus-visible { outline: 2px solid #8ff0ff; outline-offset: 2px; }
  fp3d-printer-card .p-pic img { display: block; width: 100%; height: auto; aspect-ratio: 4 / 3; object-fit: contain; box-shadow: none; border-radius: 0; }
  fp3d-printer-card figcaption { margin-top: 2px; font-size: 10px; letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.85; }
  fp3d-printer-card .fp3d-holo-plants { margin: 7px 0 0; }
  fp3d-printer-card .p-swatch { display: inline-block; width: 9px; height: 9px; margin-right: 4px; border-radius: 50%; border: 1px solid rgba(255, 255, 255, 0.6); vertical-align: -1px; }
  fp3d-printer-card[zoom] figure.p-inset { width: 32%; }
  fp3d-printer-card[zoom] .p-track b { white-space: normal; overflow-wrap: anywhere; }
  .fp3d-printer-phase-paused { color: #ffb833; }
  .fp3d-printer-phase-error { color: #ff6a5a; }
  .fp3d-printer-phase-idle, .fp3d-printer-phase-offline, .fp3d-printer-phase-finished { color: #aee9ff; }
  @media (prefers-reduced-motion: reduce) { fp3d-printer-card .fp3d-holo-car-bar i { transition: none; } }
</style>`;

export class Fp3dPrinterCard extends LitElement {
  static properties = {
    hass: { attribute: false },
    info: { attribute: false },
    name: { attribute: false },
    open: { type: Boolean },
    ro: { type: Boolean },
    zoom: { type: Boolean, reflect: true },
    _tick: { state: true },
    _failed: { state: true },
  };
  declare hass: HomeAssistant | undefined;
  declare info: PrinterCardInfo | null;
  declare name: string;
  /** Read only (a replay, a locked card): no ✕. */
  declare ro: boolean;
  /** Unfolded: every row; folded: the progress and its bar only. */
  declare open: boolean;
  /** Drawn in the zoom view (#541): the pictures larger. */
  declare zoom: boolean;
  private declare _tick: number;
  /** Picture addresses that failed to load (left out until their address changes). */
  private declare _failed: ReadonlySet<string>;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    super();
    this.info = null;
    this.name = "";
    this.ro = false;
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
    const ids = Object.values(this.info?.entities ?? {});
    return !old || ids.some((id) => id && old.states[id] !== this.hass?.states[id]);
  }

  private t(key: I18nKey): string {
    return translate(this.hass, key);
  }

  private failed(url: string): void {
    this._failed = new Set([...this._failed, url]);
  }

  private send(name: "printer-fold" | "printer-hide" | "printer-zoom" | "printer-camera", detail?: string): void {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  /** A picture button that acts on its own (the card behind it does not take the click). */
  private pic(label: string, url: string, act: () => void, base = url) {
    const stop = (e: Event) => e.stopPropagation();
    return html`<button type="button" class="p-pic" title=${label} aria-label=${label} @click=${(e: Event) => (stop(e), act())} @keydown=${stop}>
      <img class="fp3d-holo-cover" src=${url} alt="" @error=${() => this.failed(base)} />
    </button>`;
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
    const rows: [I18nKey, unknown][] = [
      ["printer_elapsed", d.elapsed !== null ? durationShort(d.elapsed) : null],
      ["printer_finish", d.finishAt !== null ? at(d.finishAt) : null],
      ["printer_nozzle", temp(d.nozzle)],
      ["printer_bed", temp(d.bed)],
      ["printer_chamber_temp", temp(d.chamber)],
      ["printer_filament", d.filament ? html`${d.filament.color ? html`<i class="p-swatch" style="background:${d.filament.color}"></i>` : nothing}${d.filament.name || d.filament.color}` : null],
      ["printer_light", light === null ? null : this.t(light ? "state_on" : "state_off")],
    ];
    const shown = rows.filter(([, v]) => v !== null);
    const layer = d.layer !== null ? `${this.t("printer_layer")} ${d.layer}${d.layers !== null ? ` / ${d.layers}` : ""}` : "";
    const fold = () => this.send("printer-fold");
    const stop = (ev: Event) => ev.stopPropagation();
    const btn = (cls: string, label: string, text: string, act: () => void) =>
      html`<button class=${cls} title=${label} aria-label=${label} @click=${(ev: Event) => (stop(ev), act())} @keydown=${stop}>${text}</button>`;
    return html`${STYLE}<div class="fp3d-holo-sheen"></div>
      <div class="fp3d-holo-scan"></div>
      <div class="fp3d-holo-body">
      <div class="fp3d-holo-head" role="button" tabindex="0" aria-expanded=${this.open ? "true" : "false"} @click=${fold} @keydown=${activateKey(fold)}>
        <span class="fp3d-holo-htext"><span title=${this.name}>🖨 ${this.name}</span><span class="fp3d-holo-live fp3d-printer-phase-${p.phase}">${busy ? "● " : ""}${p.status || this.t("printer_no_status")}</span></span>${this.ro ? nothing : btn("fp3d-holo-hide", this.t("printer_hide"), "✕", () => this.send("printer-hide"))}${this.zoom ? nothing : btn("fp3d-holo-hide fp3d-holo-zoom", this.t("holo_zoom"), "⤢", () => this.send("printer-zoom"))}
      </div>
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
                ${pic ? html`<figure>${this.pic(this.t("printer_picture_open"), pic, () => this.send("printer-zoom"))}<figcaption>${this.t("printer_picture")}</figcaption></figure>` : nothing}
                ${cam ? html`<figure class=${pic ? "p-inset" : ""}>${this.pic(this.t("printer_camera_open"), freshPicture(cam, this._tick), () => this.send("printer-camera", e.camera!), cam)}<figcaption>● ${this.t("printer_camera")}</figcaption></figure>` : nothing}
              </div>`
            : nothing}
          ${shown.length ? html`<div class="fp3d-holo-plants">${shown.map(([k, v]) => html`<span>${this.t(k)}</span><b>${v}</b>`)}</div>` : nothing}`
        : nothing}
      </div>`;
  }
}

defineElement("fp3d-printer-card", Fp3dPrinterCard);
