// The page of "3D in its own window" (#643): the editor's 3D view, big, for a second screen. The panel draws it instead
// of everything else when its address has ?mirror=<id> (mirror-link.ts); a chunk of its own, so nobody else loads it. It
// asks Home Assistant for no plan: what it shows comes from the editor, so it is always the home being edited, unsaved
// changes included. Nothing is changed or saved here: taps and drags go to the editor.
// Ported from NeonPlan 3D 4.2.0 (MIT, Mastershort).

import { css, html, LitElement, nothing, type PropertyValues } from "lit";
import { listPacks } from "../api.ts";
import { defineElement } from "../define.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { loadView, readyView } from "../load-view.ts";
import { setCustomStyles } from "../looks.ts";
import { houseTool, isToMirror, mirrorChannel, type FromMirror, type MirrorView } from "../mirror.ts";
import { ENERGY_DEVICES, type Building } from "../model.ts";
import { ensureRecipes, packTypesIn } from "../pack-recipes.ts";
import { packItem, setPacks, setPlanRecipes, type FurniturePack } from "../packs.ts";
import { controls, tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { uiIcon } from "../ui-icons.ts";
import { EDITOR_SYNC_MS } from "../viewer/pace.ts";
import type { Quality } from "../viewer/viewer3d.ts";

/** No answer this long after the hello (ms): no editor is there (an old address, a window the browser opened again). */
const NO_EDITOR_MS = 6000;

export class Fp3dMirrorPage extends LitElement {
  static properties = {
    hass: { attribute: false },
    pairId: { attribute: false },
    quality: { attribute: false },
    _view: { state: true },
    _doc: { state: true },
    _packs: { state: true },
    _gone: { state: true },
    _full: { state: true },
  };

  declare hass: HomeAssistant;
  /** The pairing's id from the address. */
  declare pairId: string;
  declare quality: Quality;
  private declare _view: MirrorView | null;
  private declare _doc: Building | null;
  private declare _packs: FurniturePack[];
  /** The editor is closed: the last state stays, nothing can be moved. */
  private declare _gone: boolean;
  private declare _full: boolean;

  private ch: BroadcastChannel | null = null;
  private waiting: ReturnType<typeof setTimeout> | undefined;
  private packsAsked: number | null = null;
  private recipesAsked = new Set<string>();

  constructor() {
    super();
    this.quality = "auto";
    this._view = null;
    this._doc = null;
    this._packs = [];
    this._gone = false;
    this._full = false;
  }

  connectedCallback(): void {
    super.connectedCallback();
    void loadView().then(
      () => this.requestUpdate(),
      (err: unknown) => console.error("Home 3D: the 3D view failed to load", err),
    );
    document.addEventListener("fullscreenchange", this.onFull);
    if (this.hasUpdated) this.join();
  }

  /** The panel draws this page before its chunk is there: `pairId` is only known from the first update on. */
  protected firstUpdated(): void {
    this.join();
  }

  private join(): void {
    if (this.ch || !this.isConnected) return;
    this.ch = mirrorChannel(this.pairId);
    if (!this.ch) {
      this._gone = true;
      return;
    }
    this.ch.onmessage = (e: MessageEvent) => this.onMessage(e.data);
    window.addEventListener("pagehide", this.leave);
    this.waiting = setTimeout(() => (this._gone = true), NO_EDITOR_MS);
    this.send({ type: "hello" });
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener("fullscreenchange", this.onFull);
    this.leave();
  }

  private readonly onFull = () => (this._full = !!document.fullscreenElement);

  private readonly leave = () => {
    clearTimeout(this.waiting);
    window.removeEventListener("pagehide", this.leave);
    this.send({ type: "bye" });
    this.ch?.close();
    this.ch = null;
  };

  private send(m: FromMirror): void {
    try {
      this.ch?.postMessage(m);
    } catch {
      // closed already
    }
  }

  private onMessage(m: unknown): void {
    if (!isToMirror(m)) return;
    clearTimeout(this.waiting);
    if (m.type === "bye") {
      this._gone = true;
      return;
    }
    if (m.building) this._doc = m.building;
    this._view = m.view;
    this._gone = false;
  }

  protected willUpdate(changed: PropertyValues): void {
    if (changed.has("_doc") && this._doc) {
      // what the panel's loader does for a plan from the backend: its recipe copies and its own styles
      setPlanRecipes(this._doc.recipes);
      setCustomStyles(this._doc.settings.styles_custom);
    }
    if (this._view && this.hass && this._view.packs !== this.packsAsked) void this.loadPacks(this._view.packs);
    if (changed.has("_doc") || changed.has("_packs")) void this.fetchRecipes();
  }

  protected updated(changed: PropertyValues): void {
    const was = changed.get("_view") as MirrorView | null | undefined;
    // into or out of the roof and energy tools: the whole house (or the floor) is framed again, as in the editor's pane.
    // Nothing else moves the camera: a selection in the plan is only marked here
    if (was && this._view && houseTool(was.tool) !== houseTool(this._view.tool)) {
      setTimeout(() => readyView<HTMLElement & { resetView(): void }>(this.renderRoot)?.resetView(), 250);
    }
  }

  /** The library, as the editor has it: items placed a moment ago have no copy in the plan yet. */
  private async loadPacks(list: number): Promise<void> {
    this.packsAsked = list;
    try {
      const packs = await listPacks(this.hass);
      if (list !== this.packsAsked) return;
      setPacks(packs);
      this.recipesAsked.clear();
      this._packs = packs;
    } catch (err) {
      console.error("Home 3D: the library did not load in the 3D window", err);
    }
  }

  /** Placed library items without a recipe yet: fetched once, then the plan is drawn again (as the editor does). */
  private async fetchRecipes(): Promise<void> {
    if (!this._doc || !this._packs.length) return;
    const types = packTypesIn(this._doc).filter((t) => !packItem(t) && !this.recipesAsked.has(t));
    if (!types.length) return;
    for (const t of types) this.recipesAsked.add(t);
    await ensureRecipes(this.hass, types);
    if (this._doc && types.some((t) => packItem(t))) this._doc = { ...this._doc };
  }

  private t(key: I18nKey): string {
    return translate(this.hass, key);
  }

  /** The whole page goes full screen, not only the view: Home Assistant's own dialogs stay visible over it. */
  private toggleFull(): void {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }

  protected render() {
    const v = this._view;
    const note = this._gone ? this.t("mirror_gone") : !v ? this.t("mirror_wait") : null;
    const house = !!v && houseTool(v.tool);
    return html`
      ${v && this._doc ? this.renderHouse(v, this._doc, house) : nothing}
      <div class="fp3d-mirror-note" role="status" aria-live="polite">${note ? html`<span>${note}</span>` : nothing}</div>
      <div class="fp3d-mirror-bar">
        ${v && !house && !this._gone
          ? html`<div class="fp3d-seg">
              <button aria-pressed=${v.wallMode === "auto"} @click=${() => this.send({ type: "walls", mode: "auto" })}>${this.t("walls_auto")}</button>
              <button aria-pressed=${v.wallMode === "cut"} @click=${() => this.send({ type: "walls", mode: "cut" })}>${this.t("walls_cut")}</button>
            </div>`
          : nothing}
        ${document.fullscreenEnabled
          ? html`<button class="fp3d-btn fp3d-mirror-full" aria-pressed=${this._full} title=${this.t("mirror_fullscreen_hint")} @click=${() => this.toggleFull()}>${uiIcon("expand")} ${this.t("mirror_fullscreen")}</button>`
          : nothing}
      </div>
    `;
  }

  /** The editor's 3D pane (editor/pane3d.ts render3d), with its selection and drags sent to the editor. */
  private renderHouse(v: MirrorView, doc: Building, house: boolean) {
    return html`<fp3d-view3d
      .walkable=${false}
      .pivotMark=${true}
      .hass=${this.hass}
      .syncPace=${EDITOR_SYNC_MS}
      .home=${v.home}
      .building=${doc}
      .canEdit=${false}
      .noSettings=${true}
      .packs=${this._packs}
      .floorId=${house ? null : v.floorId}
      .roomId=${null}
      .wallMode=${house ? "auto" : v.wallMode}
      .explode=${false}
      .roofOpens=${house ? "1" : "normal"}
      .markerMode=${"important"}
      .heatMode=${"none"}
      .theme=${v.theme}
      .showEnergy=${false}
      .holograms=${v.tool === "energy" ? true : null}
      .flows=${false}
      ?furnish=${v.furnish && !this._gone}
      .furnishTypes=${v.tool === "energy" ? ENERGY_DEVICES : v.tool === "roof" ? [] : null}
      .selectedFurniture=${v.furniture}
      .selectedSet=${v.set}
      .selectedDevice=${v.device}
      .quality=${this.quality}
      .floorThumbs=${false}
      .navButtons=${true}
      .roomLabels=${v.names}
      .floorStack=${house ? "stacked" : "single"}
      .panelOpen=${false}
      .alerts=${false}
      .scenes=${false}
      @furniture-select=${(e: CustomEvent<{ id: string | null }>) => this.send({ type: "select", kind: "furniture", id: e.detail.id })}
      @device-select=${(e: CustomEvent<{ id: string | null }>) => this.send({ type: "select", kind: "device", id: e.detail.id })}
      @furniture-move=${(e: CustomEvent<{ id: string; x: number; z: number; free?: boolean }>) => this.send({ type: "move", kind: "furniture", ...e.detail })}
      @device-move=${(e: CustomEvent<{ id: string; x: number; z: number }>) => this.send({ type: "move", kind: "device", ...e.detail })}
      @floor-tap=${(e: CustomEvent<{ floorId: string | null }>) => this.send({ type: "floor", floorId: e.detail.floorId })}
      @room-tap=${(e: CustomEvent<{ floorId: string | null; roomId: string | null }>) => this.send({ type: "room", floorId: e.detail.floorId, roomId: e.detail.roomId })}
      @plan-change=${(e: Event) => e.preventDefault()}
    ></fp3d-view3d>`;
  }

  static styles = [
    tokens,
    controls,
    css`
      /* the window is only the house: over Home Assistant's sidebar (z-index 6), under its dialogs (8) */
      :host {
        position: fixed;
        inset: 0;
        z-index: 7;
        display: block;
        background: var(--fp3d-bg, #05070d);
      }
      fp3d-view3d {
        position: absolute;
        inset: 0;
      }
      .fp3d-mirror-note {
        position: absolute;
        top: 64px;
        left: 0;
        right: 0;
        display: flex;
        justify-content: center;
        padding: 0 16px;
        pointer-events: none;
        z-index: 5;
      }
      .fp3d-mirror-note span {
        max-width: 560px;
        padding: 8px 14px;
        border-radius: 10px;
        background: rgba(8, 12, 24, 0.9);
        border: 1px solid var(--fp3d-accent, #22d3ee);
        color: #e6f6ff;
        font-size: 14px;
        text-align: center;
      }
      .fp3d-mirror-bar {
        position: absolute;
        top: 12px;
        right: 12px;
        z-index: 5;
        display: flex;
        align-items: center;
        gap: 8px;
      }
    `,
  ];
}

defineElement("fp3d-mirror-page", Fp3dMirrorPage);
