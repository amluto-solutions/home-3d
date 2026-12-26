// The rows under a search field (#811): what was asked for, how it is, and its switch. Used by the panel's search
// (view-more.ts) and a card's (find.ts), which own the field; a chunk with them.
//
//   <fp3d-results .hass .building .q .commands .plain>   commands: things one can open ("Cameras"), found by their words
//     answer-room { floorId, roomId }   answer-item SearchItem     what a tap leads to; the switch is done here, with Undo
//   key(e)   the field hands its keys on: up and down choose a row, Enter goes there

import { css, html, LitElement, nothing, type PropertyValues } from "lit";
import { defineElement } from "../define.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { iconPath } from "../icons.ts";
import type { Building } from "../model.ts";
import { allRooms, searchAnswers, type Answer } from "../search-answers.ts";
import type { SearchItem } from "../search.ts";
import { tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { switchUndo } from "../undo-bar.ts";

export interface SearchCommand {
  name: string;
  icon: unknown;
  run: () => void;
}

export class Fp3dResults extends LitElement {
  static properties = {
    hass: { attribute: false },
    building: { attribute: false },
    q: { attribute: false },
    commands: { attribute: false },
    plain: { type: Boolean },
    _at: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare building: Building | null;
  declare q: string;
  /** What the owner of the field can do besides, already chosen by what was typed. */
  declare commands: readonly SearchCommand[];
  /** Only looking: no switches (a card that switches nothing). */
  declare plain: boolean;
  declare _at: number;

  private rows: { name: string; say: string; go: () => void }[] = [];

  constructor() {
    super();
    this.building = null;
    this.q = "";
    this.commands = [];
    this.plain = false;
    this._at = 0;
  }

  protected firstUpdated(): void {
    // the house is looked through while the finger is on its way to the first letter
    const warm = () => this.hass && this.building && void searchAnswers(this.hass, this.building, "");
    if (typeof requestIdleCallback === "function") requestIdleCallback(warm, { timeout: 1500 });
  }

  protected willUpdate(changed: PropertyValues): void {
    if (changed.has("q")) this._at = 0;
  }

  key(e: KeyboardEvent): void {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      this._at = Math.max(0, Math.min(this.rows.length - 1, this._at + (e.key === "ArrowDown" ? 1 : -1)));
      void this.updateComplete.then(() => this.renderRoot.querySelector(".at")?.scrollIntoView({ block: "nearest" }));
    } else if (e.key === "Enter" && !e.isComposing) {
      // the same key press must not press the button that gets the focus next: the menu opened again over the house
      e.preventDefault();
      this.rows[this._at]?.go();
    }
  }

  private send(type: "answer-room" | "answer-item", detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  private go(a: Answer): void {
    if (a.kind === "device" && a.item) this.send("answer-item", a.item satisfies SearchItem);
    else if (a.room) this.send("answer-room", a.room);
  }

  private act(a: Answer): void {
    const hass = this.hass;
    if (!hass || !a.act) return;
    const { to, ids } = a.act;
    if (to === "on" || to === "off") void switchUndo(hass, ids, to, { from: this, ...(ids.length === 1 ? { text: translate(hass, to === "on" ? "undo_on" : "undo_off", { name: a.name }) } : {}) });
    else void switchUndo(hass, ids, { domain: "cover", service: `${to}_cover` }, { from: this, text: `${a.name}: ${translate(hass, to === "open" ? "find_open" : "find_close")}` });
  }

  protected render() {
    const hass = this.hass;
    const b = this.building;
    const q = this.q.trim();
    if (!hass || !b || !q) {
      this.rows = [];
      return nothing;
    }
    const t = (k: I18nKey, v?: Record<string, string | number>) => translate(hass, k, v);
    const answers = searchAnswers(hass, b, q);
    const notes = answers.filter((a) => a.kind === "note");
    const places = answers.filter((a) => a.kind === "room" || a.kind === "lights");
    const things = answers.filter((a) => a.kind === "device");
    const say = (a: Answer) => [a.name, a.where, a.state].filter(Boolean).join(", ");
    const all = [
      ...places.map((a) => ({ name: a.name, say: say(a), go: () => this.go(a), a, c: null as SearchCommand | null })),
      ...this.commands.map((c) => ({ name: c.name, say: c.name, go: c.run, a: null as Answer | null, c })),
      ...things.map((a) => ({ name: a.name, say: say(a), go: () => this.go(a), a, c: null as SearchCommand | null })),
    ];
    this.rows = all;
    if (!all.length && !notes.length) {
      return html`<p role="status">${t("find_none_rooms")}</p>
        <div class="rooms">${allRooms(hass, b).map((r) => html`<button @click=${() => this.send("answer-room", { floorId: r.floorId, roomId: r.roomId })}>${r.name}</button>`)}</div>
        <p class="hint">${t("find_hint")}</p>`;
    }
    const at = Math.min(this._at, all.length - 1);
    return html`${notes.map((n) => html`<p class="note" role="status">${n.name}</p>`)}
      <span class="say" aria-live="polite">${this._at ? all[at]?.say : ""}</span>
      <ul aria-label=${t("find")}>
        ${all.map((r, i) => html`${r.a?.away && !all[i - 1]?.a?.away ? html`<li class="head">${t("panel_away", { n: all.filter((x) => x.a?.away).length })}</li>` : nothing}<li class="${i === at ? "at" : ""} ${r.a?.on ? "on" : ""}">${r.a ? this.answer(r.a) : html`<button class="main" @click=${r.go}><span class="ic">${r.c!.icon}</span><span class="tx"><b>${r.name}</b></span></button>`}</li>`)}
      </ul>`;
  }

  private answer(a: Answer) {
    const hass = this.hass;
    const t = (k: I18nKey) => translate(hass, k);
    const path = a.icon === "room" ? "M4 10l8-6 8 6v10H4z" : a.icon ? iconPath(a.icon) : "M5 3h14v18H5zM12 3v18";
    const line = [a.where, a.state].filter(Boolean).join(" · ");
    const act = this.plain ? undefined : a.act;
    const word = act && t(act.to === "off" ? "state_off" : act.to === "on" ? "state_on" : act.to === "open" ? "find_open" : "find_close");
    return html`<button class="main" ?disabled=${!a.room && !a.item} @click=${() => this.go(a)}>
        <span class="ic"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${path} /></svg></span>
        <span class="tx"><b>${a.name}</b>${line ? html`<small>${line}</small>` : nothing}</span>
      </button>
      ${act
        ? act.look === "switch"
          ? html`<button class="sw" role="switch" aria-checked=${a.on ? "true" : "false"} aria-label=${a.name} @click=${() => this.act(a)}><i></i></button>`
          : html`<button class="word" aria-label=${`${a.name}: ${word}`} @click=${() => this.act(a)}>${word}</button>`
        : nothing}`;
  }

  static styles = [
    tokens,
    css`
      :host {
        display: block;
        font-size: 16px;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 4px;
      }
      li {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 60px;
        padding-right: 8px;
        border-radius: 16px;
      }
      li.head {
        min-height: 0;
        padding: 16px 8px 4px;
        color: var(--fp3d-muted);
        font-size: 15px;
        font-weight: 600;
      }
      @media (hover: hover) and (pointer: fine) {
        li.at,
        li:hover {
          background: color-mix(in srgb, var(--fp3d-text) 9%, transparent);
        }
      }
      button {
        font: inherit;
        color: inherit;
        border: 0;
        background: none;
        padding: 0;
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      button:focus-visible {
        outline: 3px solid var(--fp3d-accent);
        outline-offset: -3px;
      }
      .main {
        flex: 1;
        min-width: 0;
        min-height: 60px;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 6px 8px;
        border-radius: 16px;
        text-align: left;
      }
      .main:disabled {
        cursor: default;
      }
      .ic {
        flex: none;
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background: var(--fp3d-panel);
        color: var(--fp3d-muted);
      }
      .on .ic {
        background: var(--fp3d-warm);
        color: var(--fp3d-bg);
      }
      .tx {
        min-width: 0;
      }
      .tx b,
      .tx small {
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .tx b {
        font-weight: 650;
      }
      .tx small {
        margin-top: 2px;
        font-size: 14.5px;
        color: var(--fp3d-muted);
      }
      .word {
        flex: none;
        min-width: 76px;
        min-height: 48px;
        padding: 0 18px;
        border-radius: 16px;
        background: var(--fp3d-panel);
        font-weight: 650;
      }
      .sw {
        flex: none;
        width: 64px;
        height: 48px;
        display: grid;
        place-items: center;
        border-radius: 16px;
      }
      .sw i {
        position: relative;
        width: 56px;
        height: 32px;
        border-radius: 16px;
        background: var(--fp3d-switch-off);
        box-shadow: inset 0 0 0 1px var(--fp3d-line);
        transition: background 0.16s;
      }
      .sw i::after {
        content: "";
        position: absolute;
        top: 4px;
        left: 4px;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: #fff;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
        transition: transform 0.16s ease-out;
      }
      .sw[aria-checked="true"] i {
        background: var(--fp3d-primary);
      }
      .sw[aria-checked="true"] i::after {
        transform: translateX(24px);
        background: var(--fp3d-primary-text);
      }
      p {
        margin: 8px;
        color: var(--fp3d-muted);
        line-height: 1.4;
      }
      .note {
        color: var(--fp3d-text);
        font-weight: 650;
        font-size: 18px;
      }
      .rooms {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
        gap: 8px;
      }
      .rooms button {
        min-height: 52px;
        padding: 0 14px;
        border-radius: 16px;
        background: var(--fp3d-panel);
        text-align: left;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .say {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
      @media (prefers-reduced-motion: reduce) {
        .sw i,
        .sw i::after {
          transition: none;
        }
      }
    `,
  ];
}

defineElement("fp3d-results", Fp3dResults);
