// The camera wall of the 3D view (Kamera-Cockpit): every placed camera's picture, or one big with its live stream, in a
// window that is dragged by its header and resized by its edges (float-window.ts). A chunk of its own: it loads the
// first time the wall opens, its styles with it.

import { css, html, nothing, unsafeCSS } from "lit";
import { wallLayout } from "../camera-wall.ts";
import { entityName, isUnavailable } from "../devices.ts";
import type { Grip, WallWindow } from "../float-window.ts";
import { translate } from "../i18n.ts";
import { cameraMotionSensors } from "../markers.ts";
import { PHONE_MEDIA } from "../phone.ts";
import type { HomeAssistant } from "../types.ts";

export interface WallInput {
  hass: HomeAssistant;
  cameras: string[];
  /** The one shown big; null: all of them. */
  big: string | null;
  stream: unknown;
  /** Changes when the still pictures are to be fetched again, every so many seconds. */
  tick: number;
  every: number;
  width: number;
  height: number;
  win: WallWindow | null;
  close(): void;
  show(id: string | null): void;
  look(id: string): void;
}

/** Edges and corners of the wall to resize by (hidden on a phone, where the wall is a page). */
const grips = (win: WallWindow | null) =>
  (["n", "s", "e", "w", "ne", "nw", "se", "sw"] as Grip[]).map(
    (g) => html`<div class="fp3d-wall-rz fp3d-wall-rz-${g}" @pointerdown=${(e: PointerEvent) => win?.begin(e, g)} @pointermove=${(e: PointerEvent) => win?.move(e)} @pointerup=${() => win?.end()} @pointercancel=${() => win?.end()}></div>`,
  );

export function wallView(w: WallInput) {
  const { hass, win, big } = w;
  const t = (k: Parameters<typeof translate>[1], v?: Parameters<typeof translate>[2]) => translate(hass, k, v);
  const picture = (id: string) => {
    const st = hass.states[id];
    const src = st?.attributes.entity_picture as string | undefined;
    return src && st && !isUnavailable(st) ? html`<img src=${src.startsWith("data:") ? src : `${src}${src.includes("?") ? "&" : "?"}fp3d=${w.tick}`} alt="" />` : html`<div class="fp3d-wall-none">${t("state_unavailable")}</div>`;
  };
  const name = (id: string) => html`${entityName(hass, id)}${hass.states[id]?.state === "recording" ? html` <b>● ${t("state_recording")}</b>` : nothing}`;
  // the header: drag to move, double click to put it back (#314)
  const head = (inner: unknown, tools: unknown) => html`<div
    class="fp3d-wall-head"
    title=${t("camera_wall_move")}
    @pointerdown=${(e: PointerEvent) => win?.begin(e, "move")}
    @pointermove=${(e: PointerEvent) => win?.move(e)}
    @pointerup=${() => win?.end()}
    @pointercancel=${() => win?.end()}
    @dblclick=${(e: MouseEvent) => !(e.target as HTMLElement).closest("button") && win?.reset()}
  >
    ${inner}<span class="fp3d-wall-tools">${tools}<button class="fp3d-chip" aria-label=${t("close")} title=${t("close")} @click=${w.close}>✕</button></span>
  </div>`;
  const { cols, tile } = wallLayout(w.cameras.length, w.width, w.height);
  return html`<style>
      ${wallCss}
    </style>
    <div class="fp3d-wall">
      ${big
        ? html`${head(
              html`<button class="fp3d-chip" @click=${() => w.show(null)}>‹ ${t("camera_wall_all")}</button><span class="fp3d-wall-title">${name(big)}</span>`,
              // from here the view can look through the camera, and "back to the view" brings the wall back
              html`<button class="fp3d-chip" @click=${() => w.look(big)}>${t("through_camera")}</button>`,
            )}
            <div class="fp3d-wall-big">${w.stream ?? picture(big)}</div>`
        : html`${head(html`<span>${t("camera_wall_title")} · ${w.cameras.length} <span class="fp3d-still">${t("camera_still", { s: w.every })}</span></span>`, nothing)}
            <div class="fp3d-wall-grid" style="grid-template-columns: repeat(${cols}, ${tile}px); grid-auto-rows: ${Math.round((tile * 9) / 16)}px">
              ${w.cameras.map(
                (id) => html`<button class="fp3d-wall-cam ${cameraMotionSensors(hass, id).some((s) => hass.states[s]?.state === "on") ? "fp3d-wall-seen" : ""}" title=${t("camera_wall_big")} @click=${() => w.show(id)}>
                  ${picture(id)}<span class="fp3d-wall-name">${name(id)}</span>
                </button>`,
              )}
            </div>`}
      ${grips(win)}
    </div>`;
}

const wallCss = css`
  /* the camera wall: a glass sheet over the scene with every camera's picture */
  .fp3d-wall {
    position: absolute;
    /* by default docked to the bottom of the view, so the 3D view stays in sight above it (#266); a window moved or resized by the user (#314) is placed inline */
    inset: auto 12px calc(var(--fp3d-bottom-inset, 0px) + 12px) 12px;
    height: min(40%, 380px);
    min-width: 260px;
    min-height: 200px;
    /* a stored size is the whole window, padding and border included, so it fits inside the view (#314) */
    box-sizing: border-box;
    z-index: 5;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 16px;
    background: rgba(8, 16, 34, 0.86);
    border: 1px solid rgba(160, 240, 255, 0.4);
    box-shadow: 0 0 28px rgba(55, 224, 255, 0.25);
    overflow: auto;
  }
  /* edges and corners to resize by (#314); not on a phone, where the wall is a full width bottom sheet */
  .fp3d-wall-rz {
    position: absolute;
    z-index: 1;
    touch-action: none;
  }
  .fp3d-wall-rz-n,
  .fp3d-wall-rz-s {
    left: 16px;
    right: 16px;
    height: 8px;
    cursor: ns-resize;
  }
  .fp3d-wall-rz-e,
  .fp3d-wall-rz-w {
    top: 16px;
    bottom: 16px;
    width: 8px;
    cursor: ew-resize;
  }
  .fp3d-wall-rz-ne,
  .fp3d-wall-rz-nw,
  .fp3d-wall-rz-se,
  .fp3d-wall-rz-sw {
    width: 16px;
    height: 16px;
  }
  .fp3d-wall-rz-n,
  .fp3d-wall-rz-ne,
  .fp3d-wall-rz-nw {
    top: 0;
  }
  .fp3d-wall-rz-s,
  .fp3d-wall-rz-se,
  .fp3d-wall-rz-sw {
    bottom: 0;
  }
  .fp3d-wall-rz-e,
  .fp3d-wall-rz-ne,
  .fp3d-wall-rz-se {
    right: 0;
  }
  .fp3d-wall-rz-w,
  .fp3d-wall-rz-nw,
  .fp3d-wall-rz-sw {
    left: 0;
  }
  .fp3d-wall-rz-ne,
  .fp3d-wall-rz-sw {
    cursor: nesw-resize;
  }
  .fp3d-wall-rz-nw,
  .fp3d-wall-rz-se {
    cursor: nwse-resize;
  }
  .fp3d-wall-rz:hover {
    background: var(--fp3d-accent);
    opacity: 0.45;
  }
  /* phones: the wall is a full screen page over the view, like Settings and the View panel (#346) */
  @media ${unsafeCSS(PHONE_MEDIA)} {
    .fp3d-wall {
      inset: 0;
      height: auto;
      z-index: 12;
      border: 0;
      border-radius: 0;
      background: rgb(8, 16, 34);
      box-shadow: none;
      padding-bottom: max(env(safe-area-inset-bottom, 0px), 12px);
    }
    .fp3d-wall-rz {
      display: none;
    }
    .fp3d-wall-head {
      cursor: default;
    }
  }
  .fp3d-wall-head {
    cursor: grab;
    touch-action: none;
    user-select: none;
    gap: 8px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-weight: 600;
    color: #e6fbff;
  }
  .fp3d-wall-head .fp3d-wall-title {
    flex: 1;
    text-align: center;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding: 0 8px;
  }
  .fp3d-wall-title b {
    color: #ff6b6b;
    font-weight: 600;
  }
  .fp3d-wall-tools {
    display: flex;
    gap: 6px;
  }
  .fp3d-wall-big {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 12px;
    overflow: hidden;
    background: #0a1426;
  }
  .fp3d-wall-big img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  /* the stream player: a bare card, as wide as the sheet allows for a 16:9 picture */
  .fp3d-wall-big > hui-picture-entity-card,
  .fp3d-wall-big > hui-error-card {
    width: min(100%, calc((100vh - 200px) * 16 / 9));
    --ha-card-background: transparent;
    --ha-card-border-width: 0;
    --ha-card-box-shadow: none;
  }
  .fp3d-wall-grid {
    flex: 1;
    display: grid;
    align-content: safe center;
    justify-content: center;
    gap: 12px;
    min-height: 0;
    overflow-y: auto;
  }
  .fp3d-wall-cam {
    position: relative;
    padding: 0;
    border: 1px solid rgba(160, 240, 255, 0.3);
    border-radius: 12px;
    overflow: hidden;
    background: #0a1426;
    cursor: pointer;
    width: 100%;
    height: 100%;
  }
  .fp3d-wall-cam img,
  .fp3d-wall-none {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #8aa;
  }
  .fp3d-wall-seen {
    border-color: rgba(255, 80, 90, 0.9);
    box-shadow: 0 0 14px rgba(255, 60, 70, 0.5);
  }
  .fp3d-wall-name {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 4px 8px;
    font-size: 12px;
    text-align: left;
    color: #e6fbff;
    background: linear-gradient(transparent, rgba(0, 0, 0, 0.7));
  }
  .fp3d-wall-name b {
    color: #ff6b6b;
    font-weight: 600;
  }
`;
