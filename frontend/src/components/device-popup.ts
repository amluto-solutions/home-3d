// A camera's live picture beside the mouse (#284): it opens while the pointer rests on a camera, takes no pointer events
// and has nothing to press. A tap on the camera opens its sheet (device-sheet.ts). A chunk of its own.

import { css, html, LitElement, nothing } from "lit";
import { defineElement } from "../define.ts";
import { entityName } from "../devices.ts";
import { stillUrl } from "../device-popup-model.ts";
import { translate } from "../i18n.ts";
import { liveCamera, type LiveCamera } from "../live-camera.ts";
import { tokens } from "../styles.ts";
import { whole, wholeCss } from "../whole-picture.ts";
import type { HomeAssistant } from "../types.ts";

/** How long a still stays before the next one is fetched while the stream loads. */
const STILL_MS = 3000;

export class Fp3dDevicePopup extends LitElement {
  static properties = { hass: { attribute: false }, entity: { attribute: false }, low: { type: Boolean, reflect: true }, _tick: { state: true }, _live: { state: true } };

  declare hass: HomeAssistant;
  declare entity: string;
  /** Tablet level: no blur. */
  declare low: boolean;
  private declare _tick: number;
  private declare _live: LiveCamera | null;
  private liveOf = "";
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    super();
    this._tick = 0;
    this._live = null;
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.timer = setInterval(() => !document.hidden && this._tick++, STILL_MS);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this.timer);
    // the stream ends with its element: nothing keeps playing behind a closed picture
    this._live = null;
    this.liveOf = "";
  }

  protected updated(): void {
    const id = this.entity;
    if (this._live) this._live.hass = this.hass;
    if (this.liveOf === id) return;
    this.liveOf = id;
    this._live = null;
    liveCamera(this.hass, id).then(
      (el) => this.liveOf === id && this.isConnected && (this._live = el),
      () => undefined,
    );
  }

  protected render() {
    const st = this.hass?.states[this.entity];
    if (!st) return nothing;
    const still = stillUrl(st, this._tick);
    return html`${whole({ src: still, cls: "cam", live: this._live, inner: this._live ? html`<small>${translate(this.hass, "dp_cam_live")}</small>` : nothing })}
      <b>${entityName(this.hass, this.entity)}</b>`;
  }

  static styles = [
    tokens,
    wholeCss,
    css`
      :host {
        position: absolute;
        z-index: 30;
        width: 320px;
        max-width: calc(100% - 16px);
        box-sizing: border-box;
        padding: 8px;
        border-radius: 16px;
        border: 1px solid var(--fp3d-line);
        background: var(--fp3d-panel);
        color: var(--fp3d-text);
        box-shadow: var(--fp3d-shadow, 0 10px 30px rgba(0, 0, 0, 0.35));
        pointer-events: none;
      }
      :host([low]) {
        backdrop-filter: none;
      }
      .cam {
        position: relative;
        aspect-ratio: 16 / 9;
        border-radius: 10px;
        overflow: hidden;
        background: #000;
      }
      .cam[data-tall] {
        aspect-ratio: 1;
      }
      small {
        position: absolute;
        left: 8px;
        bottom: 6px;
        padding: 2px 8px;
        border-radius: 999px;
        background: rgba(0, 0, 0, 0.6);
        color: #fff;
        font-size: 12px;
      }
      b {
        display: block;
        padding: 8px 6px 2px;
        font-size: 15px;
      }
    `,
  ];
}

defineElement("fp3d-device-popup", Fp3dDevicePopup);
