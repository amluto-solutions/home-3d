// The panel "More" of the 3D view (#754): the search on top, then how the house is, how it looks, everything one can do,
// and every room by floor. One panel for every screen; a phone's "Search" opens it with the search and the rooms alone. It
// also holds the list "What's going on?" and the blinds. A chunk of its own (load-parts.ts), loaded when it is first
// opened or pointed at. view-bar.ts owns it: this element asks for another sheet (more-sheet) or for a deed (bar-do).

import { css, html, LitElement, nothing, type PropertyValues, type TemplateResult } from "lit";
import { defineElement } from "../define.ts";
import { formatNumber, translate, type I18nKey } from "../i18n.ts";
import { iconPath } from "../icons.ts";
import type { Building } from "../model.ts";
import { nowAct, nowLabels, nowWords } from "../now-words.ts";
import { nowItems, type NowAction, type NowInput, type NowTarget } from "../now.ts";
import { roomTiles } from "../room-tiles.ts";
import type { RoomGroup } from "../room-groups.ts";
import { searchIndex, searchItems, type SearchItem } from "../search.ts";
import { controls, tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { coverFloors, coversCss, coversList, moveCovers } from "./covers-list.ts";
import type { NowMode } from "./now-list.ts";
import "./now-list.ts";
import type { BarContext, BarInfo, BarSheet } from "./view-bar.ts";
import { ICON, icon, valueIcon } from "./view-icons.ts";

/** The four looks most homes use, as tiles; every other style is one tap further. */
const LOOKS = ["neon", "day", "realistic", "blueprint"] as const;

interface Command {
  id: string;
  icon: TemplateResult;
  label: string;
  run: () => void;
}

/** What was typed finds a command by the start of any of its words: "sha" finds Share, "tag" the look "Tag". */
export function commandHit(label: string, typed: string): boolean {
  const l = label.toLocaleLowerCase();
  return l.startsWith(typed) || l.split(/[\s–-]+/).some((w) => w.startsWith(typed));
}

export class Fp3dViewMore extends LitElement {
  static properties = {
    hass: { attribute: false },
    building: { attribute: false },
    ctx: { attribute: false },
    info: { attribute: false },
    state: { attribute: false },
    input: { attribute: false },
    sheet: { attribute: false },
    phone: { attribute: false },
    typing: { attribute: false },
    _q: { state: true },
    _at: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare building: Building | null;
  declare ctx: BarContext;
  declare info: BarInfo | null;
  declare state: { text: string; level: number };
  declare input: NowInput | null;
  declare sheet: BarSheet;
  declare phone: boolean;
  /** Opened with a key: the field takes the focus on a touch screen too. */
  declare typing: boolean;
  private declare _q: string;
  /** The result the arrow keys stand on. */
  private declare _at: number;
  private index: { b: Building; list: SearchItem[] } | null = null;

  constructor() {
    super();
    this.building = null;
    this.info = null;
    this.input = null;
    this.state = { text: "", level: 0 };
    this.sheet = "more";
    this.phone = false;
    this.typing = false;
    this._q = "";
    this._at = 0;
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private do(what: string, value: string | null = null): void {
    this.dispatchEvent(new CustomEvent("bar-do", { detail: { what, value }, bubbles: true, composed: true }));
  }

  private show(sheet: BarSheet): void {
    this.dispatchEvent(new CustomEvent("more-sheet", { detail: sheet }));
  }

  /** Closes the panel and does it. */
  private run(what: string, value: string | null = null): void {
    this.show(null);
    this.do(what, value);
  }

  protected updated(changed: PropertyValues): void {
    if (!changed.has("sheet")) return;
    this.style.minHeight = "";
    // the field on a computer, else the panel itself: a phone's keyboard would cover the list under the field
    const typing = this.typing || matchMedia("(hover: hover) and (pointer: fine)").matches;
    const field = typing ? this.renderRoot.querySelector<HTMLElement>("input") : null;
    (field ?? this.renderRoot.querySelector<HTMLElement>(".panel"))?.focus({ preventScroll: true });
  }

  /** Everything one can do from the view. A phone has the cameras and the favourites on its bar already. */
  private commands(all = false): Command[] {
    const c = this.ctx;
    const i = this.info;
    const cmd = (id: string, sign: TemplateResult, label: string, run = () => this.run(id)): Command => ({ id, icon: sign, label, run });
    const bar = this.phone && !all;
    return [
      ...(c.cameras && !bar ? [cmd("cameras", ICON.camera, this.t("cameras_short"))] : []),
      ...(i?.central && !bar ? [cmd("central", ICON.star, this.t("central_favorites"))] : []),
      ...(this.hass && this.building && coverFloors(this.hass, this.building).length ? [cmd("covers", ICON.covers, this.t("nav_covers"), () => this.show("covers"))] : []),
      ...(i?.walk ? [cmd("walk", ICON.walk, this.t("walk_title"))] : []),
      ...(c.tablet ? [] : [cmd("tt", ICON.time, this.t("tt_chip"))]),
      ...(c.share ? [cmd("share", ICON.share, this.t("share_btn"))] : []),
      ...(i?.canSave ? [cmd("save-view", ICON.plus, this.t("view_save"))] : []),
      cmd("clean", ICON.eye, this.t("bar_hide")),
      cmd("view-settings", ICON.sliders, this.t("view_btn")),
      ...(c.canEdit ? [cmd("editor", ICON.pencil, this.t("editor_short")), cmd("extensions", ICON.puzzle, this.t("ext_tab"))] : []),
      ...(c.tablet ? [] : [cmd("settings", ICON.gear, this.t("settings"))]),
      ...(c.haMenu ? [cmd("ha-menu", ICON.menu, "Home Assistant")] : []),
      ...(c.notices ? [cmd("notices", ICON.bell, this.t("notices"))] : []),
    ];
  }

  /** How the house is, and its power: each leads to the whole of it. */
  private stateRows() {
    const energy = this.info?.energy ?? [];
    return html`<div class="rows">
      <button class="row" @click=${() => this.show("now")}><i class="dot l${this.state.level}"></i><span>${this.t("now_title")}</span><small>${this.state.text}</small>${icon(ICON.right, 16)}</button>
      ${energy.length
        ? html`<button class="row" @click=${() => this.run("energy")} aria-label=${energy.map((e) => `${e.label} ${e.value}`).join(", ")}>
            <span class="vals">${energy.map((e) => html`<span class="val ${e.cls}" title=${e.label}>${icon(valueIcon(e.cls), 16)}${e.value}</span>`)}</span>${icon(ICON.right, 16)}
          </button>`
        : nothing}
    </div>`;
  }

  private looks() {
    const c = this.ctx;
    return html`<div class="seg" role="group" aria-label=${this.t("plan_view")}>
        <button aria-pressed=${!c.plan2d} @click=${() => this.do("plan2d", "0")}>${this.t("view_3d")}</button>
        <button aria-pressed=${c.plan2d} @click=${() => this.do("plan2d", "1")}>${this.t("view_2d")}</button>
      </div>
      ${c.tablet
        ? nothing
        : html`<div class="looks" role="group" aria-label=${this.t("styles_title")}>
            ${LOOKS.map((l) => html`<button class="look" aria-pressed=${c.look === l} @click=${() => this.do("look", l)}><i class="sw ${l}"></i><span>${this.t(`theme_${l}` as I18nKey)}</span></button>`)}
            <button class="look" @click=${() => this.run("styles")}><i class="sw">${icon(ICON.more, 18)}</i><span>${this.t("styles_title")}</span></button>
          </div>`}`;
  }

  private switchRow(sign: TemplateResult, name: unknown, on: boolean, label: string, flip: () => void) {
    return html`<div class="row split">${name === null ? html`<span class="row-main">${icon(sign, 20)}<span>${label}</span></span>` : name}
      <button class="switch" role="switch" aria-checked=${on} aria-label=${label} @click=${flip}><i></i></button>
    </div>`;
  }

  /** The cards in the house: the switch closes and opens them all, the name leads to the list. */
  private switches() {
    const { total, hidden } = this.ctx.cards;
    const on = hidden < total;
    return html`<div class="rows">
      ${total && !this.ctx.plan2d
        ? this.switchRow(
            ICON.card,
            html`<button class="row-main" @click=${() => this.run("cards-list")}>${icon(ICON.card, 20)}<span>${this.t("cards_btn")}</span><small>${hidden ? `${total - hidden}/${total}` : ""}</small>${icon(ICON.right, 16)}</button>`,
            on,
            this.t("cards_btn"),
            () => this.do("cards-all", on ? "0" : "1"),
          )
        : nothing}
      ${this.switchRow(ICON.solo, null, this.ctx.solo, this.t("nav_solo"), () => this.do("solo", this.ctx.solo ? "0" : "1"))}
    </div>`;
  }

  private views() {
    const i = this.info;
    if (!i?.views.length) return nothing;
    return html`<div class="chips" role="group" aria-label=${this.t("views_bar")}>
      ${i.views.map((v) => html`<button class="tile" @click=${() => this.run("saved-view", v.id)}>${v.name}</button>`)}
      ${i.canSave ? html`<button class="tile" aria-label=${this.t("view_manage")} title=${this.t("view_manage")} @click=${() => this.run("views-edit")}>${icon(ICON.pencil, 18)}</button>` : nothing}
    </div>`;
  }

  /** Every room by floor, with its temperature; the chosen floor's come first. */
  private rooms() {
    const hass = this.hass!;
    const c = this.ctx;
    const tiles = new Map(this.building ? roomTiles(hass, this.building, null).map((r) => [r.roomId, r]) : []);
    const groups: RoomGroup[] = [...c.groups].sort((a, b) => Number(b.id === c.floorId) - Number(a.id === c.floorId));
    return groups.map((g) => {
      const rooms = g.rooms.filter((r) => !r.hidden);
      return rooms.length
        ? html`<section>
            ${c.floors.length > 1 ? html`<h3>${g.name}</h3>` : nothing}
            <div class="tiles">
              ${rooms.map((r) => {
                const tile = tiles.get(r.id);
                return html`<button class="tile" aria-pressed=${r.id === c.roomId} @click=${() => this.run("room", `${g.id}|${r.id}`)}><span>${r.name}</span>${tile?.temp != null ? html`<small>${formatNumber(hass, tile.temp, 1)}°</small>` : nothing}</button>`;
              })}
            </div>
          </section>`
        : nothing;
    });
  }

  private hits(q: string): { icon: unknown; name: string; where: string; run: () => void }[] {
    const b = this.building;
    const hass = this.hass;
    if (!q || !b || !hass) return [];
    if (this.index?.b !== b) this.index = { b, list: searchIndex(hass, b) };
    const looks = this.ctx.tablet ? [] : LOOKS.map((l) => ({ icon: ICON.sliders, label: this.t(`theme_${l}` as I18nKey), run: () => this.run("look", l) }));
    const plans = [0, 1].map((n) => ({ icon: ICON.house, label: this.t(n ? "view_2d" : "view_3d"), run: () => this.run("plan2d", String(n)) }));
    const now = { icon: ICON.list, label: this.t("now_title"), run: () => this.show("now") };
    return [
      ...[...this.commands(true), now, ...looks, ...plans]
        .filter((c) => commandHit(c.label, q))
        .slice(0, 4)
        .map((c) => ({ icon: icon(c.icon, 18), name: c.label, where: "", run: c.run })),
      ...searchItems(this.index.list, q).map((it) => ({
        icon: html`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${it.icon ? iconPath(it.icon as Parameters<typeof iconPath>[0]) : "M4 10l8-6 8 6v10H4z"} /></svg>`,
        name: it.name,
        where: it.where,
        // a room by its name opens like a tapped one; a device: the house flies to it
        run: () => {
          if (it.kind === "room" && it.roomId) return this.run("room", `${it.floorId}|${it.roomId}`);
          this.show(null);
          this.dispatchEvent(new CustomEvent("bar-find", { detail: it, bubbles: true, composed: true }));
        },
      })),
    ];
  }

  private main() {
    const q = this._q.trim().toLocaleLowerCase();
    const hits = this.hits(q);
    const at = Math.min(this._at, Math.max(0, hits.length - 1));
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        this._at = Math.max(0, Math.min(hits.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)));
      } else if (e.key === "Enter") hits[at]?.run();
    };
    const mic = this.info?.mic ? html`<button class="ghost" aria-label=${this.t("voice_button")} title=${this.t("voice_button")} @click=${() => this.run("mic")}>${icon(ICON.mic, 20)}</button>` : nothing;
    return html`<div class="field">
        ${icon(ICON.search, 20)}
        <input
          type="search"
          role="combobox"
          aria-expanded=${hits.length > 0}
          aria-controls="hits"
          aria-activedescendant=${hits.length ? `hit-${at}` : nothing}
          aria-label=${this.t("find")}
          placeholder=${this.t("find_placeholder")}
          .value=${this._q}
          @input=${(e: Event) => {
            // the panel stands on the bar: with fewer lines it would sink away under the field one types in
            this.style.minHeight ||= `${this.offsetHeight}px`;
            this._q = (e.target as HTMLInputElement).value;
            this._at = 0;
          }}
          @keydown=${key}
        />
        ${mic}
      </div>
      <div class="scroll">
        ${q
          ? html`<div class="hits" id="hits" role="listbox" aria-label=${this.t("find")}>
              ${hits.length
                ? hits.map((h, i) => html`<button class="row" role="option" id=${`hit-${i}`} aria-selected=${i === at} @click=${h.run}>${h.icon}<span>${h.name}</span><small>${h.where}</small></button>`)
                : html`<p class="none">${this.t("find_none")}</p>`}
            </div>`
          : this.sheet === "find"
            ? this.rooms()
            : html`${this.stateRows()} ${this.looks()}
                <div class="tools">${this.commands().map((x) => html`<button class="tool" @click=${x.run}>${icon(x.icon)}<span>${x.label}</span></button>`)}</div>
                ${this.views()} ${this.switches()} ${this.rooms()}
                <div class="home"><slot name="home">${this.ctx.homeName ? html`<small>${this.ctx.homeName}</small>` : nothing}</slot></div>
                ${this.info?.stats ? html`<p class="none">${this.info.stats}</p>` : nothing}`}
      </div>`;
  }

  private covers() {
    const hass = this.hass!;
    const floors = this.building ? coverFloors(hass, this.building) : [];
    return html`<header><h2>${this.t("nav_covers")}</h2><button class="ghost" aria-label=${this.t("close")} @click=${() => this.show(null)}>✕</button></header>
      <div class="scroll">${coversList(floors, { allUp: this.t("nav_all_up"), allDown: this.t("nav_all_down") }, (ids, service) => moveCovers(hass, ids, service))}</div>`;
  }

  private now() {
    const hass = this.hass!;
    return html`<fp3d-now-list
      mode="page"
      .items=${this.input ? nowItems(this.input, nowWords(hass, this.input.away)) : []}
      .labels=${nowLabels(hass)}
      @now-mode=${(e: CustomEvent<NowMode>) => this.show(e.detail === "check" ? "check" : null)}
      @now-go=${(e: CustomEvent<NowTarget>) => this.dispatchEvent(new CustomEvent("more-go", { detail: e.detail }))}
      @now-act=${(e: CustomEvent<NowAction>) => nowAct(hass, e.detail)}
    ></fp3d-now-list>`;
  }

  protected render() {
    if (!this.hass || !this.ctx) return nothing;
    const name = this.t(this.sheet === "now" ? "now_title" : this.sheet === "covers" ? "nav_covers" : this.sheet === "find" ? "find" : "nav_more");
    return html`<div class="panel" role="dialog" tabindex="-1" aria-label=${name}>${this.sheet === "now" ? this.now() : this.sheet === "covers" ? this.covers() : this.main()}</div>`;
  }

  static styles = [
    tokens,
    controls,
    coversCss,
    css`
      :host {
        display: flex;
        flex-direction: column;
        font-size: 14px;
        --hover: color-mix(in srgb, var(--fp3d-text) 9%, transparent);
        --soft: color-mix(in srgb, var(--fp3d-text) 7%, transparent);
      }
      .panel {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-height: 0;
        padding: 14px;
        box-sizing: border-box;
        border-radius: 20px;
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
        overflow: hidden;
        outline: none;
        animation: up 160ms ease-out;
      }
      @keyframes up {
        from {
          opacity: 0;
          translate: 0 8px;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .panel {
          animation: none;
        }
      }
      :host(.now) .panel {
        padding: 0;
      }
      button {
        font: inherit;
        color: inherit;
        border: 0;
        background: none;
        cursor: pointer;
        min-height: 44px;
        padding: 0;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      button:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -2px;
      }
      svg {
        flex: none;
        display: block;
      }
      small {
        font-size: 12.5px;
        color: var(--fp3d-muted);
      }
      .scroll {
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        min-height: 0;
        display: grid;
        gap: 14px;
        margin: 0 -14px -14px;
        padding: 0 14px 14px;
      }
      .scroll section + section {
        margin-top: 0;
      }
      header {
        display: flex;
        align-items: center;
      }
      h2 {
        flex: 1;
        margin: 0 0 0 4px;
        font: 700 19px var(--fp3d-title-font);
      }
      h3 {
        margin: 0 0 6px;
        font: 600 13px var(--fp3d-font);
        color: var(--fp3d-muted);
      }
      .field {
        display: flex;
        align-items: center;
        gap: 10px;
        padding-inline-start: 12px;
        border: 1px solid var(--fp3d-line);
        border-radius: 14px;
        color: var(--fp3d-muted);
      }
      .field:focus-within {
        border-color: var(--fp3d-accent);
      }
      input {
        flex: 1;
        min-width: 0;
        height: 46px;
        border: 0;
        background: none;
        color: var(--fp3d-text);
        font: inherit;
        font-size: 16px;
        outline: none !important;
      }
      input::-webkit-search-cancel-button {
        display: none;
      }
      .ghost {
        width: 44px;
        display: grid;
        place-items: center;
        border-radius: 13px;
      }
      .rows,
      .hits {
        display: grid;
      }
      .row,
      .row-main {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        padding: 4px 10px;
        box-sizing: border-box;
        border-radius: 12px;
        text-align: start;
        font-weight: 500;
      }
      .row > span,
      .row-main > span {
        flex: 1;
        min-width: 0;
      }
      .row > small {
        max-width: 60%;
        text-align: end;
      }
      .row > svg:last-child,
      .row-main > svg:last-child {
        color: var(--fp3d-muted);
      }
      .row[aria-selected="true"] {
        background: var(--hover);
      }
      .row.split {
        padding: 0;
      }
      .row.split .row-main {
        flex: 1;
        min-height: 44px;
      }
      .vals {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 16px;
      }
      .val {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .val svg {
        color: var(--fp3d-muted);
      }
      .val.solar svg {
        color: var(--fp3d-warm, #ffb547);
      }
      .val.battery svg {
        color: var(--fp3d-ok, #4ade80);
      }
      .dot {
        flex: none;
        width: 10px;
        height: 10px;
        margin: 0 5px;
        border-radius: 50%;
        background: var(--fp3d-ok, #4ade80);
      }
      .dot.l1 {
        background: var(--fp3d-warm, #ffb547);
      }
      .dot.l2 {
        background: var(--fp3d-danger);
      }
      .switch {
        flex: none;
        width: 54px;
        display: grid;
        place-items: center;
      }
      .switch i {
        position: relative;
        width: 38px;
        height: 22px;
        border-radius: 11px;
        background: color-mix(in srgb, var(--fp3d-muted) 55%, transparent);
        transition: background 0.15s;
      }
      .switch i::after {
        content: "";
        position: absolute;
        top: 2px;
        inset-inline-start: 2px;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #fff;
        transition: inset-inline-start 0.15s;
      }
      .switch[aria-checked="true"] i {
        background: var(--fp3d-primary);
      }
      .switch[aria-checked="true"] i::after {
        inset-inline-start: 18px;
      }
      .seg {
        display: flex;
        padding: 3px;
        border-radius: 14px;
        background: var(--soft);
      }
      .seg button {
        flex: 1;
        border-radius: 11px;
        font-weight: 600;
        color: var(--fp3d-muted);
      }
      .seg button[aria-pressed="true"],
      .tile[aria-pressed="true"] {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
      }
      .looks,
      .tools {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 4px;
      }
      .tools {
        grid-template-columns: repeat(auto-fill, minmax(max(80px, 14%), 1fr));
      }
      .look,
      .tool {
        display: grid;
        justify-items: center;
        align-content: start;
        gap: 6px;
        padding: 8px 2px;
        border-radius: 12px;
        font-size: 12.5px;
        line-height: 1.2;
        text-align: center;
        overflow-wrap: break-word;
        hyphens: auto;
      }
      .sw {
        display: grid;
        place-items: center;
        width: 100%;
        max-width: 64px;
        height: 38px;
        box-sizing: border-box;
        border-radius: 10px;
        border: 1px solid var(--fp3d-line);
      }
      .sw.neon {
        background: linear-gradient(160deg, #060b18 40%, #123a6b 40% 44%, #37e0ff 44% 48%, #0c1a34 48%);
      }
      .sw.day {
        background: linear-gradient(160deg, #cfe6fb 45%, #ffffff 45% 62%, #9cc58a 62%);
      }
      .sw.realistic {
        background: linear-gradient(160deg, #86b7e6 40%, #d8b892 40% 64%, #5b7d43 64%);
      }
      .sw.blueprint {
        background: linear-gradient(160deg, #000 42%, #fff 42% 50%, #000 50%);
      }
      .look[aria-pressed="true"] {
        font-weight: 700;
      }
      .look[aria-pressed="true"] .sw {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
      .tiles {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 150px), 1fr));
        gap: 6px;
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .tile {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 12px;
        border-radius: 12px;
        background: var(--soft);
        text-align: start;
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      .tile small {
        flex: none;
      }
      .tile[aria-pressed="true"] small {
        color: inherit;
      }
      .home:not(:has(small)):empty {
        display: none;
      }
      .none {
        margin: 0;
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      @media (hover: hover) {
        .ghost:hover,
        button.row:hover,
        .row-main:is(button):hover,
        .tool:hover,
        .look:hover {
          background: var(--hover);
        }
      }
      /* a phone: from the buttons up, over the whole width */
      :host(.phone) .panel {
        border-radius: 20px 20px 0 0;
        box-shadow: none;
      }
    `,
  ];
}

defineElement("fp3d-view-more", Fp3dViewMore);
