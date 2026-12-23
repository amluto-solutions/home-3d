// The SpaceMouse's row in Settings > Screen and controls (#766): connect one, give it back, turn the other way. A chunk
// of its own, loaded when the row is first drawn. It draws in the page's own styles (no shadow root), and its texts come
// from the page. The device itself is read by viewer/spacemouse.ts, which starts and stops with this device's setting.

import { html, LitElement, nothing } from "lit";
import { defineElement } from "../define.ts";
import { FILTER, isSpaceMouse, type Hid, type HidDevice } from "../viewer/spacemouse.ts";
import type { DevicePrefs, TextKey } from "./registry.ts";

const hid = (): Hid | undefined => (navigator as { hid?: Hid }).hid;

export class SpaceMouseRow extends LitElement {
  static properties = { t: { attribute: false }, prefs: { attribute: false }, _there: { state: true }, _failed: { state: true } };

  declare t: (key: TextKey) => string;
  declare prefs: DevicePrefs;
  /** One that may be used is plugged in; null until the browser has said so. */
  private declare _there: boolean | null;
  private declare _failed: boolean;

  constructor() {
    super();
    this.t = (key) => key;
    this._there = null;
    this._failed = false;
  }

  protected createRenderRoot(): HTMLElement {
    return this;
  }

  connectedCallback(): void {
    super.connectedCallback();
    hid()?.addEventListener("connect", this.look);
    hid()?.addEventListener("disconnect", this.look);
    void this.look();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    hid()?.removeEventListener("connect", this.look);
    hid()?.removeEventListener("disconnect", this.look);
  }

  /** Those the browser has given this page: SpaceMice only. */
  private async mice(): Promise<HidDevice[]> {
    return ((await hid()?.getDevices()) ?? []).filter(isSpaceMouse);
  }

  private readonly look = async (): Promise<void> => {
    this._there = (await this.mice()).length > 0;
  };

  private set(key: string, on: boolean): void {
    this.prefs.set(key, on ? "1" : null);
    // the views listen for this (spacemouse-on.ts)
    this.dispatchEvent(new CustomEvent("device-change", { detail: { id: key }, bubbles: true, composed: true }));
    this.requestUpdate();
  }

  /** The browser asks which one; only SpaceMice are on its list. */
  async connect(): Promise<void> {
    this._failed = false;
    try {
      const chosen = (await hid()!.requestDevice({ filters: [FILTER] })).filter(isSpaceMouse);
      // the question was closed without a choice
      if (!chosen.length) return;
      for (const d of chosen) if (!d.opened) await d.open();
      this._there = true;
      this.set("spacemouse", true);
    } catch (err) {
      console.warn("Home 3D: the SpaceMouse could not be connected", err);
      this._failed = true;
    }
  }

  /** The views let go of it, and the browser takes back the page's right to it. */
  async disconnect(): Promise<void> {
    this._failed = false;
    this.set("spacemouse", false);
    for (const d of await this.mice()) {
      if (d.opened) await d.close().catch(() => undefined);
      // refused while it is still closing: once more, a moment later
      await d.forget?.().catch(() => new Promise((ok) => setTimeout(ok, 200)).then(() => d.forget?.())).catch(() => undefined);
    }
    this._there = false;
  }

  protected render() {
    const t = this.t;
    if (!hid()) return html`<p class="st-sub">${t("st_spacemouse_https")}</p>`;
    const on = this.prefs.get("spacemouse") === "1";
    const other = this.prefs.get("spacemouse_other") === "1";
    const lost = on && this._there === false;
    const says = this._failed ? "st_spacemouse_failed" : lost ? "st_spacemouse_lost" : on ? "st_spacemouse_on" : null;
    return html`<div class="st-actions">
        <p class="st-sub" style="flex: 1 1 220px"><span role="status">${says ? t(says) : nothing}</span>${says ? html`<br />` : nothing}${t("st_spacemouse_new")}</p>
        ${on ? html`<button class="fp3d-btn" aria-pressed=${other} @click=${() => this.set("spacemouse_other", !other)}>${t("st_spacemouse_other")}</button>` : nothing}
        ${on && !lost ? nothing : html`<button class="fp3d-btn" @click=${() => void this.connect()}>${t("card_connect")}</button>`}
        ${on ? html`<button class="fp3d-btn" @click=${() => void this.disconnect()}>${t("card_disconnect")}</button>` : nothing}
      </div>`;
  }
}

defineElement("fp3d-spacemouse-row", SpaceMouseRow);
