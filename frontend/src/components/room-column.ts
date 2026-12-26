// The rooms beside the house on a computer (#813): the search on top, then every floor with its rooms, the lights on and how
// warm it is. A click goes there; the chosen floor and room are marked. It stays where it is, whatever else opens. A chunk
// of its own (load-parts.ts): only a wide window with a mouse draws it.

import { css, html, LitElement, nothing } from "lit";
import { defineElement } from "../define.ts";
import { translate, type I18nKey } from "../i18n.ts";
import type { LitRoom } from "../lights-once.ts";
import type { Building } from "../model.ts";
import { isLive, roomRows, type RoomRow } from "../room-rows.ts";
import type { RoomTile } from "../room-tiles.ts";
import { tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import type { BarContext } from "./view-bar.ts";
import { ICON, icon } from "./view-icons.ts";

export class Fp3dRoomColumn extends LitElement {
  static properties = { hass: { attribute: false }, building: { attribute: false }, ctx: { attribute: false }, tiles: { attribute: false }, lit: { attribute: false }, warn: { attribute: false }, _others: { state: true } };

  declare hass: HomeAssistant | undefined;
  declare building: Building | null;
  declare ctx: BarContext;
  declare tiles: RoomTile[];
  declare lit: LitRoom[];
  /** The rooms that ask for a look now. */
  declare warn: ReadonlySet<string>;
  private declare _others: boolean;

  constructor() {
    super();
    this.warn = new Set();
    this._others = false;
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private go(what: string, value: string | null): void {
    this.dispatchEvent(new CustomEvent("column-go", { detail: { what, value } }));
  }

  private row(r: RoomRow) {
    const live = isLive(r);
    const says = r.on ? this.t("home_night_n_on", { n: r.on }) : r.open ? this.t("home_n_open", { n: r.open }) : r.playing ? this.t("home_playing") : "";
    return html`<button class="row ${live ? "live" : ""} ${r.open ? "warn" : r.warn ? "danger" : ""}" aria-current=${r.id === this.ctx.roomId ? "true" : nothing} @click=${() => this.go("room", `${r.floorId}|${r.id}`)}>
      <span>${r.name}</span>${says ? html`<b>${says}</b>` : nothing}${r.temp ? html`<small>${r.temp}</small>` : nothing}
    </button>`;
  }

  protected render() {
    const { hass, building: b, ctx: c } = this;
    if (!hass || !b || !c) return nothing;
    const many = c.floors.length > 1;
    const key = /mac|iphone|ipad/i.test(navigator.platform ?? "") ? "⌘ K" : "Ctrl K";
    const list = roomRows(hass, b, c.groups, this.tiles, this.lit, c.roomId, this.warn);
    return html`<button class="find" aria-haspopup="dialog" @click=${() => this.dispatchEvent(new CustomEvent("column-find"))}>${icon(ICON.search, 18)}<span>${this.t("find")}</span><kbd>${key}</kbd></button>
      <nav aria-label=${this.t("rooms")}>
        ${c.plan2d ? nothing : html`<button class="row all" aria-current=${!c.floorId && !c.roomId ? "true" : nothing} @click=${() => this.go("floor", null)}>${icon(ICON.house, 18)}<span>${this.t("all_floors")}</span></button>`}
        ${list.floors.map(
          (g) => html`${many ? html`<button class="floor" aria-current=${c.floorId === g.id && !c.roomId ? "true" : nothing} @click=${() => this.go("floor", g.id)}>${g.name}</button>` : nothing}
            ${g.rooms.map((r) => this.row(r))}`,
        )}
        ${list.other.length
          ? html`<button class="floor other" aria-expanded=${this._others} @click=${() => (this._others = !this._others)}>${this.t("home_other_rooms", { n: list.other.length })}${icon(ICON.right, 14)}</button>
              ${this._others ? list.other.map((r) => this.row(r)) : nothing}`
          : nothing}
      </nav>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 8px;
        box-sizing: border-box;
        padding: 14px 10px 0;
        background: var(--fp3d-chrome-solid);
        border-inline-end: 1px solid var(--fp3d-line);
        font-size: 0.9375rem;
        color: var(--fp3d-text);
      }
      button {
        font: inherit;
        color: inherit;
        border: 0;
        background: none;
        text-align: start;
        cursor: pointer;
        box-sizing: border-box;
        width: 100%;
      }
      button:focus-visible {
        outline: 3px solid var(--fp3d-accent);
        outline-offset: -3px;
      }
      svg {
        flex: none;
      }
      .find {
        flex: none;
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 48px;
        padding: 0 12px;
        border-radius: 14px;
        background: color-mix(in srgb, var(--fp3d-text) 8%, transparent);
        color: var(--fp3d-muted);
      }
      .find span {
        flex: 1;
      }
      kbd {
        font: 600 0.75rem var(--fp3d-font);
        color: var(--fp3d-muted);
      }
      nav {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        scrollbar-width: thin;
        padding-bottom: 14px;
      }
      .row,
      .floor {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 38px;
        padding: 0 12px;
        border-radius: 11px;
      }
      .floor {
        min-height: 34px;
        margin-top: 10px;
        font-size: 0.8125rem;
        font-weight: 600;
        color: var(--fp3d-muted);
      }
      .row span {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        unicode-bidi: plaintext;
      }
      .live span {
        font-weight: 650;
      }
      /* a dot in front: seen from afar, without colour alone telling it */
      .live::before {
        content: "";
        flex: none;
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--fp3d-accent);
      }
      .live.warn::before {
        background: var(--fp3d-warm, #ffb547);
      }
      .live.danger::before {
        background: var(--fp3d-danger);
        width: 9px;
        height: 9px;
      }
      .warn b {
        color: var(--fp3d-text);
      }
      .other svg {
        transition: rotate 0.15s;
      }
      .other[aria-expanded="true"] svg {
        rotate: 90deg;
      }
      b {
        font-weight: 650;
        color: var(--fp3d-accent);
      }
      small {
        min-width: 38px;
        text-align: end;
        font-size: 0.875rem;
        font-variant-numeric: tabular-nums;
        color: var(--fp3d-muted);
      }
      [aria-current] {
        background: color-mix(in srgb, var(--fp3d-accent) 16%, transparent);
        box-shadow: inset 0 0 0 1.5px var(--fp3d-accent);
        color: var(--fp3d-text);
        font-weight: 650;
      }
      @media (hover: hover) {
        button:not([aria-current]):hover {
          background: color-mix(in srgb, var(--fp3d-text) 9%, transparent);
        }
      }
    `,
  ];
}

defineElement("fp3d-room-column", Fp3dRoomColumn);
