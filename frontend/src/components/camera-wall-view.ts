// The camera wall (#810): every camera of the plan once, by the name of its place, the front door first and large. A tap
// opens Home Assistant's own view of the camera; the small house on a tile shows where the camera stands (#844). A tall
// picture has a tall tile. A chunk of its own: it loads the first time the wall opens.
//
//   <fp3d-camera-wall .hass .building .win .every>
//     wall-close   wall-house (entity: its place in the house)
//
// It draws its own pictures: only tiles on the screen, few at a time, no larger than the tile, so 21 cameras do not
// stall a phone, and the 3D view does nothing for them.

import { css, html, LitElement, nothing, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { cameraSees, stillUrl, wallCameras, wallGrid, type WallCamera } from "../camera-wall.ts";
import { defineElement } from "../define.ts";
import type { Grip, WallWindow } from "../float-window.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { openMoreInfo } from "../markers.ts";
import type { Building } from "../model.ts";
import { tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { uiIcon } from "../ui-icons.ts";
import { drawSoft, noteShape } from "../whole-picture.ts";
import { ICON, icon } from "./view-icons.ts";

/** How many pictures are fetched at once. */
const AT_ONCE = 3;
/** A picture that does not come in this time gives its place in the queue to the next (ms). */
const PATIENCE = 12000;

const waiting: (() => Promise<void>)[] = [];
let running = 0;
function queue(job: () => Promise<void>): void {
  waiting.push(job);
  pump();
}
function pump(): void {
  while (running < AT_ONCE && waiting.length) {
    running++;
    void waiting
      .shift()!()
      .catch(() => undefined)
      .finally(() => {
        running--;
        pump();
      });
  }
}

/** The cameras whose picture is higher than wide, as their last picture said: their tiles are tall at once next time. */
const tall = new Set<string>();

/**
 * A camera's still that renews itself while it is on the screen; the old picture stays until the new one is decoded.
 * One that is higher than wide is shown whole, with the same picture soft at its sides (`data-tall`, event `still-shape`).
 */
export class Fp3dStill extends HTMLElement {
  /** The address for a width in pixels; null: there is no picture now. */
  url: (tick: number, width: number) => string | null = () => null;
  every = 5;
  private tick = 0;
  private seen = false;
  private queued = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private watch: IntersectionObserver | undefined;

  connectedCallback(): void {
    if (typeof IntersectionObserver === "undefined") {
      this.seen = true;
      this.next(0);
      return;
    }
    this.watch = new IntersectionObserver(([e]) => {
      this.seen = !!e?.isIntersecting;
      if (this.seen) this.next(this.firstElementChild ? this.every * 1000 : 0);
      else clearTimeout(this.timer);
    });
    this.watch.observe(this);
  }

  disconnectedCallback(): void {
    clearTimeout(this.timer);
    this.watch?.disconnect();
    this.seen = false;
  }

  private next(ms: number): void {
    clearTimeout(this.timer);
    if (this.queued) return;
    this.timer = setTimeout(() => {
      if (!this.seen) return;
      if (document.hidden) return this.next(this.every * 1000);
      this.queued = true;
      queue(() => this.load());
    }, ms);
  }

  private async load(): Promise<void> {
    try {
      if (!this.seen) return;
      // sharp on a phone's screen, but never the camera's full 4K
      const width = Math.min(1600, Math.ceil((this.clientWidth * Math.min(2, devicePixelRatio || 1)) / 80) * 80);
      const src = this.url(this.tick++, width);
      if (!src) return void this.replaceChildren();
      const img = new Image();
      img.alt = "";
      img.src = src;
      await Promise.race([img.decode(), new Promise((_, no) => setTimeout(() => no(new Error("slow")), PATIENCE))]);
      const high = noteShape(src, img) < 1 && img.naturalHeight > 0;
      if (high) {
        const soft = document.createElement("canvas");
        drawSoft(soft, img);
        this.replaceChildren(soft, img);
      } else this.replaceChildren(img);
      if (high === this.hasAttribute("data-tall")) return;
      this.toggleAttribute("data-tall", high);
      this.dispatchEvent(new CustomEvent("still-shape", { detail: high }));
    } catch {
      // the last picture stays; the next one may come
    } finally {
      this.queued = false;
      if (this.seen) this.next(this.every * 1000);
    }
  }
}

const GRIPS: Grip[] = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];

export class Fp3dCameraWall extends LitElement {
  static properties = {
    hass: { attribute: false },
    building: { attribute: false },
    win: { attribute: false },
    every: { attribute: false },
    _w: { state: true },
    _h: { state: true },
    _off: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare building: Building | null;
  declare win: WallWindow | null;
  declare every: number;
  declare _w: number;
  declare _h: number;
  /** The names of the cameras that are offline show. */
  declare _off: boolean;

  private cams: WallCamera[] = [];
  private size: ResizeObserver | undefined;

  constructor() {
    super();
    this.building = null;
    this.win = null;
    this.every = 5;
    this._w = 0;
    this._h = 0;
    this._off = false;
  }

  connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver === "undefined") return;
    this.size = new ResizeObserver(() => {
      this._w = this.clientWidth;
      this._h = this.clientHeight;
    });
    this.size.observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.size?.disconnect();
  }

  /** Home Assistant hands over a new hass with every state that changes: only the cameras and what they see count. */
  protected shouldUpdate(changed: PropertyValues): boolean {
    if (changed.size > 1 || !changed.has("hass")) return true;
    const old = changed.get("hass") as HomeAssistant | undefined;
    const now = this.hass;
    if (!old || !now || old.entities !== now.entities) return true;
    return this.cams.some((c) => old.states[c.id] !== now.states[c.id] || old.states[c.big] !== now.states[c.big] || cameraSees(old, c.id) !== cameraSees(now, c.id));
  }

  protected firstUpdated(): void {
    // the keys work at once; no button wears a ring that nobody asked for
    this.tabIndex = -1;
    this.focus({ preventScroll: true });
  }

  private send(type: "wall-close" | "wall-house", detail?: string): void {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  private head() {
    const win = this.win;
    const t = (k: I18nKey) => translate(this.hass, k);
    return html`<header
      class=${win?.rect ? "free" : ""}
      title=${win?.rect ? t("camera_wall_move") : nothing}
      @pointerdown=${(e: PointerEvent) => win?.rect && win.begin(e, "move")}
      @pointermove=${(e: PointerEvent) => win?.move(e)}
      @pointerup=${() => win?.end()}
      @pointercancel=${() => win?.end()}
      @dblclick=${(e: MouseEvent) => !(e.target as HTMLElement).closest("button") && win?.reset()}
    >
      <h2>${t("panel_cameras")}</h2>
      <button class="x" aria-label=${t("close")} title=${t("close")} @click=${() => this.send("wall-close")}>${uiIcon("x")}</button>
    </header>`;
  }

  private tile(c: WallCamera, hero: boolean) {
    const hass = this.hass!;
    const t = (k: I18nKey) => translate(hass, k);
    const sees = cameraSees(hass, c.id);
    const shape = (e: Event) => {
      if ((e as CustomEvent<boolean>).detail) tall.add(c.id);
      else tall.delete(c.id);
      this.requestUpdate();
    };
    const live = `${c.name}: ${t("camera_live")}`;
    const house = `${c.name}: ${t("camera_in_house")}`;
    return html`<div class="cam ${hero ? "hero" : ""} ${tall.has(c.id) ? "tall" : ""} ${sees ? "sees" : ""}">
      <fp3d-still .every=${this.every} .url=${(tick: number, width: number) => (this.hass ? stillUrl(this.hass, c.id, tick, width) : null)} @still-shape=${shape}></fp3d-still>
      <button class="open" aria-label=${live} title=${t("camera_live")} @click=${() => openMoreInfo(this, c.big)}></button>
      <span class="name">${c.name}</span>${sees ? html`<span class="seen">${t("camera_seen")}</span>` : nothing}
      <button class="house" aria-label=${house} title=${t("camera_in_house")} @click=${() => this.send("wall-house", c.big)}>${icon(ICON.house, 22)}</button>
    </div>`;
  }

  protected render() {
    const hass = this.hass;
    if (!hass || !this.building) return nothing;
    this.cams = wallCameras(hass, this.building);
    const t = (k: I18nKey, v?: Record<string, string | number>) => translate(hass, k, v);
    const on = this.cams.filter((c) => !c.offline);
    const off = this.cams.filter((c) => c.offline);
    const { cols, row, hero } = wallGrid(
      on.map((c) => ({ tall: tall.has(c.id), door: c.group === "door" })),
      this._w || this.clientWidth,
      this._h || this.clientHeight,
    );
    return html`${this.head()}
      <div class="all">
        <div class="grid" style="--cols:${cols};--row:${row}px">${repeat(on, (c) => c.id, (c, i) => this.tile(c, i === 0 && hero))}</div>
        ${this.cams.length ? nothing : html`<p class="none">${t("cameras_none")}</p>`}
        ${off.length
          ? html`<div class="off">
              <button aria-expanded=${this._off ? "true" : "false"} @click=${() => (this._off = !this._off)}>${off.length === 1 ? t("cameras_offline_one") : t("cameras_offline", { n: off.length })} ${uiIcon("down")}</button>
              ${this._off ? html`<p>${off.map((c) => c.name).join(", ")}</p>` : nothing}
            </div>`
          : nothing}
      </div>
      ${GRIPS.map((g) => html`<div class="rz rz-${g}" @pointerdown=${(e: PointerEvent) => this.win?.begin(e, g)} @pointermove=${(e: PointerEvent) => this.win?.move(e)} @pointerup=${() => this.win?.end()} @pointercancel=${() => this.win?.end()}></div>`)}`;
  }

  static styles = [
    tokens,
    css`
      :host {
        outline: none;
        position: absolute;
        /* the wall takes the whole view, only the bar at the foot stays; a window made smaller by its edges (#314) is placed inline */
        inset: 0 0 var(--fp3d-bottom-inset, 0px) 0;
        min-width: 260px;
        min-height: 200px;
        /* a stored size is the whole window, padding and border included, so it fits inside the view (#314) */
        box-sizing: border-box;
        z-index: 12;
        display: flex;
        flex-direction: column;
        padding: 0 24px;
        background: var(--fp3d-bg);
        color: var(--fp3d-text);
        font-size: 16px;
        overflow: hidden;
      }
      :host([hidden]) {
        display: none;
      }
      :host([data-free]) {
        border: 1px solid var(--fp3d-line);
        border-radius: 20px;
        box-shadow: var(--fp3d-shadow);
      }
      button {
        font: inherit;
        color: inherit;
        border: 0;
        background: none;
        padding: 0;
        cursor: pointer;
      }
      button:focus-visible {
        outline: 3px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
      header {
        flex: none;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 14px 0 10px;
        user-select: none;
      }
      header.free {
        cursor: grab;
        touch-action: none;
      }
      h2 {
        flex: 1;
        min-width: 0;
        margin: 0;
        font: 700 26px/1.2 var(--fp3d-title-font);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .x {
        flex: none;
        display: grid;
        place-items: center;
        width: 48px;
        height: 48px;
        border-radius: 50%;
        background: var(--fp3d-panel);
        font-size: 18px;
      }
      .all {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
        padding: 4px 4px 24px;
        margin: 0 -4px;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
        /* the height of a 16:9 tile; a tall picture has two of them */
        grid-auto-rows: var(--row);
        grid-auto-flow: dense;
        gap: 12px;
      }
      .cam {
        position: relative;
        border-radius: 18px;
        overflow: hidden;
        background: var(--fp3d-panel);
        /* a tile off the screen costs nothing */
        content-visibility: auto;
      }
      .hero {
        grid-column: span 2;
        grid-row: span 2;
      }
      .tall {
        grid-row: span 2;
      }
      .hero.tall {
        grid-row: span 3;
      }
      .open {
        position: absolute;
        inset: 0;
        width: 100%;
        border-radius: inherit;
      }
      .open:focus-visible {
        outline-offset: -4px;
      }
      /* where the camera stands: a quiet button of its own */
      .house {
        position: absolute;
        top: 6px;
        right: 6px;
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background: rgba(0, 0, 0, 0.55);
        color: #fff;
      }
      fp3d-still {
        display: block;
        width: 100%;
        height: 100%;
      }
      fp3d-still img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      fp3d-still[data-tall] {
        position: relative;
      }
      fp3d-still[data-tall] :is(img, canvas) {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
      }
      fp3d-still[data-tall] img {
        object-fit: contain;
      }
      /* words over a picture: white on their own shade, whatever the style */
      .name {
        position: absolute;
        inset: auto 0 0;
        padding: 26px 14px 10px;
        color: #fff;
        font-weight: 650;
        line-height: 1.2;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        background: linear-gradient(transparent, rgba(0, 0, 0, 0.78));
        pointer-events: none;
      }
      .hero .name {
        font-size: 20px;
      }
      .sees::after {
        content: "";
        position: absolute;
        inset: 0;
        border: 3px solid var(--fp3d-warm);
        border-radius: inherit;
        pointer-events: none;
      }
      .seen {
        position: absolute;
        top: 10px;
        left: 10px;
        padding: 4px 10px;
        border-radius: 999px;
        background: rgba(0, 0, 0, 0.72);
        color: #fff;
        font-size: 14px;
        pointer-events: none;
      }
      .off,
      .none {
        margin-top: 12px;
        color: var(--fp3d-muted);
      }
      .off button {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 48px;
      }
      .off p {
        margin: 0 0 8px;
      }
      /* edges and corners to resize by (#314); not on a phone, where the wall is a page */
      .rz {
        position: absolute;
        z-index: 1;
        touch-action: none;
      }
      .rz-n,
      .rz-s {
        left: 16px;
        right: 16px;
        height: 6px;
        cursor: ns-resize;
      }
      .rz-e,
      .rz-w {
        top: 16px;
        bottom: 16px;
        width: 6px;
        cursor: ew-resize;
      }
      .rz-ne,
      .rz-nw,
      .rz-se,
      .rz-sw {
        width: 14px;
        height: 14px;
      }
      .rz-n,
      .rz-ne,
      .rz-nw {
        top: 0;
      }
      .rz-s,
      .rz-se,
      .rz-sw {
        bottom: 0;
      }
      .rz-e,
      .rz-ne,
      .rz-se {
        right: 0;
      }
      .rz-w,
      .rz-nw,
      .rz-sw {
        left: 0;
      }
      .rz-ne,
      .rz-sw {
        cursor: nesw-resize;
      }
      .rz-nw,
      .rz-se {
        cursor: nwse-resize;
      }
      .rz:hover {
        background: var(--fp3d-accent);
        opacity: 0.45;
      }
      @media (max-width: 700px), (max-height: 500px), (pointer: coarse) {
        .rz {
          display: none;
        }
      }
      @media (max-width: 700px) {
        :host {
          padding: 0 16px;
        }
        header {
          padding-top: calc(12px + env(safe-area-inset-top, 0px));
        }
      }
    `,
  ];
}

defineElement("fp3d-still", Fp3dStill);
defineElement("fp3d-camera-wall", Fp3dCameraWall);
