// A camera's live picture (#284): it opens while the pointer rests on a camera and goes with the pointer (which may rest
// on the picture too), or stays by itself (`kept`). Each has the button that closes it (#918). A tap on the camera opens its sheet (device-sheet.ts). A chunk of its own.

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
  static properties = { hass: { attribute: false }, entity: { attribute: false }, low: { type: Boolean, reflect: true }, kept: { type: Boolean, reflect: true }, _tick: { state: true }, _live: { state: true } };

  declare hass: HomeAssistant;
  declare entity: string;
  /** Tablet level: no blur. */
  declare low: boolean;
  /** It does not go with the mouse. */
  declare kept: boolean;
  private declare _tick: number;
  private declare _live: LiveCamera | null;
  private liveOf = "";
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    super();
    this._tick = 0;
    this.kept = false;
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
      <b>${entityName(this.hass, this.entity)}</b>
      <button title=${translate(this.hass, "close")} aria-label=${translate(this.hass, "close")} @click=${() => this.dispatchEvent(new CustomEvent("close"))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>`;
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
      button {
        position: absolute;
        inset-block-start: 14px;
        inset-inline-end: 14px;
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: rgba(8, 12, 22, 0.72);
        color: #fff;
        cursor: pointer;
      }
      button:hover {
        background: rgba(8, 12, 22, 0.9);
      }
      button:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
      svg {
        width: 20px;
        height: 20px;
        fill: none;
        stroke: currentColor;
        stroke-width: 2.2;
        stroke-linecap: round;
      }
      b {
        display: block;
        padding: 8px 6px 2px;
        font-size: 15px;
      }
    `,
  ];
}

defineElement("h3d-device-popup", Fp3dDevicePopup);
