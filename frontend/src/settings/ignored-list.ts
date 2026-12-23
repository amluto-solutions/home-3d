// The warnings dismissed for good (#138), each with its way back; never a safety warning. A chunk of its own, loaded when
// the row is first drawn: Settings' first open has no room for it. It draws in the page's own styles (no shadow root).

import { html, LitElement } from "lit";
import { defineElement } from "../define.ts";
import { entityName } from "../devices.ts";
import type { HomeAssistant } from "../types.ts";

interface Ignored {
  kind: string;
  entity: string;
}

export class IgnoredList extends LitElement {
  static properties = { hass: { attribute: false }, list: { attribute: false }, disabled: { attribute: false }, none: { attribute: false }, t: { attribute: false }, put: { attribute: false } };

  declare hass: HomeAssistant | undefined;
  declare list: Ignored[];
  declare disabled: boolean;
  /** What an empty list says. */
  declare none: string;
  declare t: (key: string) => string;
  /** Keeps the list that is left. */
  declare put: (list: Ignored[]) => void;

  protected createRenderRoot(): HTMLElement {
    return this;
  }

  protected render() {
    const { hass, list, t } = this;
    if (!list.length) return html`<p class="st-sub">${this.none}</p>`;
    return html`<style>
        .st-list {
          display: grid;
          gap: 6px;
        }
        .st-list-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 4px 4px 4px 10px;
          border: 1px solid var(--fp3d-line);
          border-radius: 8px;
          background: var(--fp3d-bg2);
          font-size: 13px;
        }
        .st-list-row span {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      </style>
      <div class="st-list">
      ${list.map((a) => {
        const key = `alert_short_${a.kind}`;
        const kind = t(key);
        return html`<div class="st-list-row">
          <span title=${a.entity}>${kind === key ? a.kind : kind} · ${hass ? entityName(hass, a.entity) : a.entity}</span>
          <button class="fp3d-btn" ?disabled=${this.disabled} @click=${() => this.put(list.filter((x) => x.kind !== a.kind || x.entity !== a.entity))}>${t("alert_restore")}</button>
        </div>`;
      })}
    </div>`;
  }
}

defineElement("fp3d-ignored-list", IgnoredList);
