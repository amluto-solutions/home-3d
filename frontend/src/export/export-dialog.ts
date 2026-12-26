// The Export dialog (#634), opened from the editor's Backup section: a plan drawing to scale (PDF or SVG, one floor or
// all), a picture of the 3D view (PNG) and the house as a 3D model (GLB for Blender, STL for printing). A lazy chunk of
// the editor (home-3d-editor-export-dialog-<hash>.js): nothing of it loads before an editor opens it, never on a wall tablet.

import { backPane } from "../back-pane.ts";
import { defineElement } from "../define.ts";
import { css, html, LitElement, nothing } from "lit";
import { modalFocus } from "../dialog-focus.ts";
import { dress } from "../components/ask-dialog.ts";
import type { Building } from "../model.ts";
import type { LengthUnit } from "../units.ts";
import { controls, tokens } from "../styles.ts";
import { onVeil } from "../veil.ts";
import { planSheet, SCALES, type Orientation, type Paper, type PlanSheet } from "./plan-sheet.ts";
import { sheetsToSvg } from "./svg.ts";
import { sheetsToPdf } from "./pdf.ts";
import { houseParts, triangleCount, type ViewerParts } from "./house-mesh.ts";
import { writeGlb } from "./glb.ts";
import { writeStl } from "./stl.ts";
import { fileStem, save } from "./files.ts";
import { capturePng, pictureSize, viewSize, type ViewerPicture } from "./png.ts";

export type ExportViewer = ViewerParts & ViewerPicture;

export interface ExportOptions {
  building: Building;
  home: string;
  /** The floor the editor shows (the dialog starts on it). */
  floorId: string | null;
  unit: LengthUnit;
  lang: string | undefined;
  /** The language with the home's country, for the date. */
  dates?: string;
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** The editor's 3D view, if it is open. */
  viewer: () => ExportViewer | null;
  /** Opens the 3D view beside the plan; null where there is none (Settings › Backup). */
  showViewer: (() => void) | null;
  /** The element that opened the dialog (for its look). */
  from?: Element | null;
}

const FACTORS = [1, 2, 4] as const;
const PRINT_SCALES = [50, 100, 200] as const;

export class ExportDialog extends LitElement {
  static properties = {
    _floor: { state: true },
    _paper: { state: true },
    _orient: { state: true },
    _scale: { state: true },
    _furniture: { state: true },
    _factor: { state: true },
    _transparent: { state: true },
    _modelFloor: { state: true },
    _modelFurniture: { state: true },
    _roof: { state: true },
    _printScale: { state: true },
    _msg: { state: true },
    _tick: { state: true },
  };

  options!: ExportOptions;
  private declare _floor: string;
  private declare _paper: Paper;
  private declare _orient: Orientation;
  private declare _scale: number | "auto";
  private declare _furniture: boolean;
  private declare _factor: number;
  private declare _transparent: boolean;
  private declare _modelFloor: string;
  private declare _modelFurniture: boolean;
  private declare _roof: boolean;
  private declare _printScale: number;
  private declare _msg: { text: string; ok: boolean } | null;
  /** Bumped while the 3D view opens, so the dialog sees it arrive. */
  private declare _tick: number;
  private poll: ReturnType<typeof setInterval> | undefined;

  constructor() {
    super();
    this._floor = "all";
    this._paper = "a4";
    this._orient = "landscape";
    this._scale = "auto";
    this._furniture = true;
    this._factor = 2;
    this._transparent = false;
    this._modelFloor = "all";
    this._modelFurniture = true;
    this._roof = true;
    this._printScale = 100;
    this._msg = null;
    this._tick = 0;
  }

  private t(key: string, vars?: Record<string, string | number>): string {
    return this.options.t(key, vars);
  }

  connectedCallback(): void {
    super.connectedCallback();
    const f = this.options.floorId;
    if (f && this.floors.some((x) => x.id === f)) this._floor = f;
    // the 3D view may still be opening (or be closed): the dialog draws anew when that changes
    let had = !!this.options.viewer();
    this.poll = setInterval(() => {
      const has = !!this.options.viewer();
      if (has !== had) this._tick++;
      had = has;
    }, 700);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this.poll);
  }

  private get floors() {
    return [...this.options.building.floors].filter((f) => f.rooms.some((r) => r.points.length >= 3)).sort((a, b) => a.elevation - b.elevation);
  }

  private close = (): void => this.remove();

  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    this.close();
  };

  private num = (v: number, digits: number): string => new Intl.NumberFormat(this.options.lang, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);

  private get day(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private memo: { key: string; sheets: PlanSheet[] } | null = null;

  /** The sheets for the choices made (kept while they stay: the dialog also draws for the other sections' choices). */
  private sheets(): PlanSheet[] {
    const key = [this._floor, this._paper, this._orient, this._scale, this._furniture].join("|");
    if (this.memo?.key !== key) this.memo = { key, sheets: this.makeSheets() };
    return this.memo.sheets;
  }

  private makeSheets(): PlanSheet[] {
    const o = this.options;
    const date = new Intl.DateTimeFormat(o.dates ?? o.lang, { dateStyle: "long" }).format(new Date());
    const floors = this._floor === "all" ? this.floors : this.floors.filter((f) => f.id === this._floor);
    return floors.map((f) =>
      planSheet(o.building, f, {
        paper: this._paper,
        orientation: this._orient,
        scale: this._scale,
        furniture: this._furniture,
        home: o.home,
        date,
        unit: o.unit,
        num: this.num,
        scaleText: (scale, paper) => this.t("export_sheet_scale", { scale, paper }),
        unitsText: this.t(o.unit === "imperial" ? "export_sheet_feet" : "export_sheet_metres"),
      }),
    );
  }

  private planName(ext: string): string {
    const floor = this._floor === "all" ? "plans" : fileStem(this.floors.find((f) => f.id === this._floor)?.name ?? "plan");
    return `home-3d-${fileStem(this.options.home)}-${floor}-${this.day}.${ext}`;
  }

  private savePlan(kind: "pdf" | "svg"): void {
    try {
      const sheets = this.sheets().map((s) => s.sheet);
      if (kind === "pdf") save(this.planName("pdf"), sheetsToPdf(sheets) as BlobPart, "application/pdf");
      else save(this.planName("svg"), sheetsToSvg(sheets), "image/svg+xml");
    } catch (err) {
      this.fail(err);
    }
  }

  private fail(err: unknown): void {
    this._msg = { text: this.t("export_failed", { error: String((err as Error)?.message ?? err) }), ok: false };
  }

  private async savePng(): Promise<void> {
    const v = this.options.viewer();
    if (!v) return;
    try {
      const blob = await capturePng(v, this._factor, this._transparent);
      save(`home-3d-${fileStem(this.options.home)}-view-${this.day}.png`, blob, "image/png");
      this._msg = null;
    } catch (err) {
      this.fail(err);
    }
  }

  private saveModel(kind: "glb" | "stl"): void {
    const v = this.options.viewer();
    if (!v) return;
    try {
      const parts = houseParts(v, { floors: this._modelFloor === "all" ? null : [this._modelFloor], furniture: this._modelFurniture, roof: this._roof, roofName: this.t("export_roof") });
      const tris = triangleCount(parts.filter((p) => kind === "glb" || p.kind !== "glass"));
      if (!tris) {
        this._msg = { text: this.t("export_model_empty"), ok: false };
        return;
      }
      const floor = this._modelFloor === "all" ? "house" : fileStem(this.floors.find((f) => f.id === this._modelFloor)?.name ?? "floor");
      const name = `home-3d-${fileStem(this.options.home)}-${floor}-${this.day}`;
      if (kind === "glb") save(`${name}.glb`, writeGlb(parts) as BlobPart, "model/gltf-binary");
      else save(`${name}-1-${this._printScale}.stl`, writeStl(parts, this._printScale, this.options.home) as BlobPart, "model/stl");
      this._msg = { text: this.t("export_model_done", { n: new Intl.NumberFormat(this.options.lang).format(tris) }), ok: true };
    } catch (err) {
      this.fail(err);
    }
  }

  private seg<T extends string | number>(label: string, value: T, choices: readonly [T, string][], set: (v: T) => void) {
    return html`<div class="ex-field">
      <span class="ex-label">${label}</span>
      <div class="fp3d-seg" role="group" aria-label=${label}>
        ${choices.map(([v, text]) => html`<button type="button" aria-pressed=${String(v === value)} @click=${() => set(v)}>${text}</button>`)}
      </div>
    </div>`;
  }

  private floorSelect(value: string, set: (v: string) => void) {
    return html`<label class="fp3d-field ex-select"
      >${this.t("export_floor")}
      <select @change=${(e: Event) => set((e.target as HTMLSelectElement).value)}>
        <option value="all" ?selected=${value === "all"}>${this.t("export_all_floors")}</option>
        ${this.floors.map((f) => html`<option value=${f.id} ?selected=${value === f.id}>${f.name}</option>`)}
      </select></label
    >`;
  }

  private check(label: string, value: boolean, set: (v: boolean) => void) {
    return html`<label class="ex-check"><input type="checkbox" .checked=${value} @change=${(e: Event) => set((e.target as HTMLInputElement).checked)} /> ${label}</label>`;
  }

  protected render() {
    void this._tick;
    const sheets = this.floors.length ? this.sheets() : [];
    const first = sheets[0];
    const paper = this._paper.toUpperCase();
    const preview = first ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sheetsToSvg([first.sheet]))}` : null;
    const tooBig = sheets.filter((s) => !s.fits);
    const viewer = this.options.viewer();
    let pngSize = "";
    if (viewer) {
      try {
        const s = viewSize(viewer);
        const p = pictureSize(s.w, s.h, this._factor, s.max);
        pngSize = `${p.w} × ${p.h} px`;
      } catch {
        pngSize = "";
      }
    }
    return html`<div class="ex-backdrop" @click=${(e: Event) => onVeil(e) && this.close()} @keydown=${this.onKey}>
      <div class="ex" role="dialog" aria-modal="true" aria-label=${this.t("export_title")} ${modalFocus()} ${backPane("export", this.close)}>
        <header class="ex-head">
          <h2>${this.t("export_title")}</h2>
          <button class="fp3d-btn ex-close" @click=${this.close}>${this.t("export_close")}</button>
        </header>
        ${this._msg ? html`<p class="ex-msg ${this._msg.ok ? "ok" : "bad"}" role="status">${this._msg.text}</p>` : nothing}
        <div class="ex-body">
          <section class="ex-card ex-plan">
            <h3>${this.t("export_plan")}</h3>
            <p class="fp3d-sub">${this.t("export_plan_hint")}</p>
            <div class="ex-row">
              ${this.floorSelect(this._floor, (v) => (this._floor = v))}
              ${this.seg(this.t("export_paper"), this._paper, [["a4", "A4"], ["a3", "A3"]], (v) => (this._paper = v))}
              ${this.seg(this.t("export_orientation"), this._orient, [["landscape", this.t("export_landscape")], ["portrait", this.t("export_portrait")]], (v) => (this._orient = v))}
            </div>
            <div class="ex-row">
              ${this.seg<number | "auto">(this.t("export_scale"), this._scale, [["auto", this.t("export_scale_auto")], ...SCALES.slice(0, 3).map((s): [number, string] => [s, `1:${s}`])], (v) => (this._scale = v))}
              ${this.check(this.t("export_furniture"), this._furniture, (v) => (this._furniture = v))}
            </div>
            ${first
              ? html`<p class="fp3d-sub ${tooBig.length ? "ex-warn" : ""}" role="status">
                  ${tooBig.length ? this.t("export_too_big", { scale: `1:${tooBig[0].scale}`, paper }) : this.t("export_fits", { scale: `1:${first.scale}`, paper })}
                </p>`
              : html`<p class="fp3d-sub">${this.t("export_no_rooms")}</p>`}
            ${preview ? html`<img class="ex-preview ${this._orient}" src=${preview} alt=${this.t("export_preview")} />` : nothing}
            <div class="fp3d-actions">
              <button class="fp3d-btn fp3d-primary" ?disabled=${!first} @click=${() => this.savePlan("pdf")}>${this.t("export_pdf")}</button>
              <button class="fp3d-btn" ?disabled=${!first} @click=${() => this.savePlan("svg")}>${this.t("export_svg")}</button>
            </div>
          </section>
          <div class="ex-side">
            <section class="ex-card">
              <h3>${this.t("export_png")}</h3>
              <p class="fp3d-sub">${this.t("export_png_hint")}</p>
              ${viewer
                ? html`<div class="ex-row">
                      ${this.seg(this.t("export_png_size"), this._factor, FACTORS.map((f): [number, string] => [f, `${f}×`]), (v) => (this._factor = v))}
                      ${this.check(this.t("export_png_transparent"), this._transparent, (v) => (this._transparent = v))}
                    </div>
                    ${pngSize ? html`<p class="fp3d-sub">${pngSize}</p>` : nothing}
                    <div class="fp3d-actions"><button class="fp3d-btn fp3d-primary" @click=${() => this.savePng()}>${this.t("export_png_download")}</button></div>`
                : this.needs3d()}
            </section>
            <section class="ex-card">
              <h3>${this.t("export_model")}</h3>
              <p class="fp3d-sub">${this.t("export_model_hint")}</p>
              ${viewer
                ? html`<div class="ex-row">${this.floorSelect(this._modelFloor, (v) => (this._modelFloor = v))}</div>
                    <div class="ex-row">
                      ${this.check(this.t("export_furniture"), this._modelFurniture, (v) => (this._modelFurniture = v))}
                      ${this.check(this.t("export_roof"), this._roof, (v) => (this._roof = v))}
                    </div>
                    <div class="ex-row">
                      ${this.seg(this.t("export_stl_scale"), this._printScale, PRINT_SCALES.map((s): [number, string] => [s, `1:${s}`]), (v) => (this._printScale = v))}
                    </div>
                    <div class="fp3d-actions">
                      <button class="fp3d-btn fp3d-primary" @click=${() => this.saveModel("glb")}>${this.t("export_glb")}</button>
                      <button class="fp3d-btn" @click=${() => this.saveModel("stl")}>${this.t("export_stl")}</button>
                    </div>`
                : this.needs3d()}
            </section>
          </div>
        </div>
      </div>
    </div>`;
  }

  private needs3d() {
    const show = this.options.showViewer;
    if (!show) return html`<p class="fp3d-sub">${this.t("export_needs_editor")}</p>`;
    return html`<p class="fp3d-sub">${this.t("export_needs_3d")}</p>
      <div class="fp3d-actions"><button class="fp3d-btn" @click=${() => show()}>${this.t("export_show_3d")}</button></div>`;
  }

  static styles = [
    tokens,
    controls,
    css`
      :host {
        position: fixed;
        inset: 0;
        z-index: 20;
      }
      .ex-backdrop {
        position: absolute;
        inset: 0;
        background: rgba(2, 4, 10, 0.6);
        display: grid;
        place-items: center;
        padding: 12px;
      }
      .ex {
        width: min(1180px, 100%);
        max-height: 100%;
        overflow: auto;
        background: var(--fp3d-chrome-solid, #0d1424);
        color: var(--fp3d-text);
        border: 1px solid var(--fp3d-line);
        border-radius: 16px;
        padding: 0 16px 16px;
        box-sizing: border-box;
      }
      .ex-head {
        position: sticky;
        top: 0;
        z-index: 2;
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 0 -16px;
        padding: 12px 16px;
        background: var(--fp3d-chrome-solid, #0d1424);
        border-bottom: 1px solid var(--fp3d-line);
      }
      .ex-head h2 {
        margin: 0;
        font-size: 20px;
      }
      .ex-close {
        margin-left: auto;
      }
      .ex-msg {
        margin: 12px 0 0;
        padding: 8px 12px;
        border-radius: 10px;
        border: 1px solid var(--fp3d-line);
      }
      .ex-msg.bad {
        border-color: var(--fp3d-danger);
      }
      .ex-body {
        display: grid;
        grid-template-columns: minmax(0, 1.5fr) minmax(280px, 1fr);
        gap: 16px;
        margin-top: 14px;
        align-items: start;
      }
      @media (max-width: 860px) {
        .ex-body {
          grid-template-columns: 1fr;
        }
      }
      .ex-side {
        display: grid;
        gap: 16px;
      }
      .ex-card {
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        padding: 12px 14px 14px;
        display: grid;
        gap: 10px;
        align-content: start;
      }
      .ex-card h3 {
        margin: 0;
        font-size: 16px;
      }
      .ex-card .fp3d-sub {
        margin: 0;
        color: var(--fp3d-muted);
        font-size: 13px;
      }
      .ex-card .fp3d-sub.ex-warn {
        color: var(--fp3d-danger);
      }
      .ex-row {
        display: flex;
        flex-wrap: wrap;
        gap: 10px 14px;
        align-items: end;
      }
      .ex-field {
        display: grid;
        gap: 4px;
      }
      .ex-label {
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .ex-select select {
        min-width: 160px;
      }
      .ex-check {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 34px;
        font-size: 14px;
      }
      .ex-check input {
        width: 18px;
        height: 18px;
        accent-color: var(--fp3d-primary);
      }
      .ex-preview {
        display: block;
        max-width: 100%;
        max-height: 62vh;
        width: auto;
        height: auto;
        margin: 0 auto;
        border-radius: 6px;
        background: #fff;
        box-shadow: 0 1px 6px rgba(0, 0, 0, 0.35);
      }
      .fp3d-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
    `,
  ];
}

defineElement("fp3d-export-dialog", ExportDialog);

/** Open the Export dialog over the page. */
export function openExportDialog(options: ExportOptions): void {
  document.querySelector("fp3d-export-dialog")?.remove();
  const el = document.createElement("fp3d-export-dialog") as ExportDialog;
  el.options = options;
  dress(el, options.from);
  document.body.append(el);
}
