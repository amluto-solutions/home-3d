// The rows of the menu behind "More" (view-more.ts) and of its pages that are parts of their own (view-panel.ts): one look
// for a row that leads on, a switch, a choice and a heading (#824).

import { css, html, nothing, type TemplateResult } from "lit";
import type { CardWhen } from "../card-rests.ts";
import type { I18nKey } from "../i18n.ts";
import { ICON, icon } from "./view-icons.ts";

/** A row that leads on; `note`: what it is at now. */
export const menuRow = (sign: TemplateResult | null, label: string, run: () => void, note = "") =>
  html`<button class="row" @click=${run}>${sign ? icon(sign, 22) : nothing}<span>${label}</span>${note ? html`<small>${note}</small>` : nothing}${icon(ICON.right, 16)}</button>`;

/** A row that switches: all of it is the switch. */
export const menuSwitch = (sign: unknown, on: boolean, label: string, flip: () => void, hint?: string) =>
  html`<button class="row switch" role="switch" aria-checked=${on ? "true" : "false"} title=${hint ?? nothing} @click=${flip}>${sign}<span>${label}</span><i class="sw-i" aria-hidden="true"></i></button>`;

/** A row with a few choices side by side; the arrow keys go through them. */
export const menuSegment = <T>(sign: unknown, label: string, now: T, choices: readonly (readonly [T, string])[], pick: (v: T) => void) => {
  const key = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const row = e.currentTarget as HTMLElement;
    const back = step * (row.matches(":dir(rtl)") && /Left|Right/.test(e.key) ? -1 : 1);
    const to = (choices.findIndex(([v]) => v === now) + back + choices.length) % choices.length;
    pick(choices[to]![0]);
    row.querySelectorAll("button")[to]?.focus();
  };
  return html`<div class="row choose">${sign}<span>${label}</span><span class="seg-i" role="radiogroup" aria-label=${label} @keydown=${key}>${choices.map(([v, text]) => html`<button role="radio" aria-checked=${v === now ? "true" : "false"} tabindex=${v === now ? 0 : -1} @click=${() => v !== now && pick(v)}>${text}</button>`)}</span></div>`;
};

/** A floating card and when it shows (#842): by itself, always or never. */
export const cardWhenRow = (c: { name: string; icon: string; when: CardWhen }, t: (k: I18nKey) => string, pick: (when: CardWhen) => void) =>
  menuSegment<CardWhen>(html`<span class="ic" aria-hidden="true">${c.icon}</span>`, c.name, c.when, [[null, t("choose_auto")], ["always", t("choose_always")], ["never", t("choose_never")]], pick);

export const menuCss = css`
  :host {
    --hover: color-mix(in srgb, var(--fp3d-text) 9%, transparent);
    --soft: color-mix(in srgb, var(--fp3d-text) 7%, transparent);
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
    font-size: 0.875rem;
    color: var(--fp3d-muted);
  }
  h3 {
    margin: 0 0 8px 4px;
    font: 600 0.9375rem var(--fp3d-font);
    color: var(--fp3d-muted);
  }
  .list {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
  }
  .row {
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
  .row > span {
    flex: 1;
    min-width: 0;
  }
  .row > small {
    max-width: 60%;
    text-align: end;
  }
  .row > svg:last-child {
    color: var(--fp3d-muted);
  }
  .list .row {
    min-height: 58px;
    font-size: 1.0625rem;
    border-radius: 16px;
  }
  .list .row > svg:first-child:not(:last-child) {
    color: var(--fp3d-accent);
  }
  .row .ic {
    flex: none;
    width: 22px;
    text-align: center;
  }
  .sw-i {
    flex: none;
    position: relative;
    width: 38px;
    height: 22px;
    border-radius: 11px;
    background: color-mix(in srgb, var(--fp3d-muted) 55%, transparent);
    transition: background 0.15s;
  }
  .sw-i::after {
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
  .switch[aria-checked="true"] .sw-i {
    background: var(--fp3d-primary);
  }
  .switch[aria-checked="true"] .sw-i::after {
    inset-inline-start: 18px;
  }
  /* a few choices side by side; with a long name or very large text they go below it */
  .row.choose {
    flex-wrap: wrap;
    gap: 2px 10px;
    padding-inline-end: 4px;
    cursor: default;
  }
  .row.choose:hover {
    background: none;
  }
  .row.choose > span:not(.ic, .seg-i) {
    flex: 1 1 7rem;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .row > .seg-i {
    display: flex;
    flex: none;
    margin-inline-start: auto;
    border-radius: 12px;
    background: var(--soft);
  }
  .seg-i button {
    min-width: 48px;
    padding-inline: 10px;
    border-radius: 12px;
    font-size: 0.875rem;
    color: var(--fp3d-muted);
  }
  .seg-i button[aria-checked="true"] {
    background: var(--fp3d-primary);
    color: var(--fp3d-primary-text, #fff);
    font-weight: 600;
  }
  /* a choice: its label at the left, what it is at as a field at the right */
  .row.pick {
    flex-wrap: wrap;
    gap: 2px 12px;
    padding-inline-end: 4px;
    cursor: pointer;
  }
  /* very large text: the field goes below its name */
  .row.pick > span,
  .starts > span {
    flex: 1 1 6.5rem;
    min-width: 0;
  }
  .row.pick select,
  .starts select {
    flex: 1.3 1 9.5rem;
    box-sizing: border-box;
    min-width: 0;
    max-width: 100%;
    min-height: 44px;
    padding-inline: 14px 32px;
    font: inherit;
    font-size: 1rem;
    color: inherit;
    border: 1px solid var(--fp3d-line);
    border-radius: 12px;
    text-overflow: ellipsis;
    cursor: pointer;
    appearance: none;
    /* the small arrow of a list */
    background:
      linear-gradient(45deg, transparent 50%, var(--fp3d-muted) 50%) calc(100% - 17px) 55% / 6px 6px no-repeat,
      linear-gradient(-45deg, transparent 50%, var(--fp3d-muted) 50%) calc(100% - 11px) 55% / 6px 6px no-repeat,
      var(--soft);
  }
  :is(.row.pick, .starts) select:dir(rtl) {
    background-position:
      11px 55%,
      17px 55%,
      0 0;
  }
  :is(.row.pick, .starts) select:focus-visible {
    outline: 2px solid var(--fp3d-accent);
    outline-offset: -2px;
  }
  .none {
    margin: 0;
    font-size: 0.875rem;
    color: var(--fp3d-muted);
  }
  @media (hover: hover) {
    button.row:hover {
      background: var(--hover);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .sw-i,
    .sw-i::after {
      transition: none;
    }
  }
`;
