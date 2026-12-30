// The list to choose from that every <select> of ours opens (#827, ../select-list.ts): large rows, a mark at the present
// choice, the arrow keys, a search from a dozen rows on. On a wide screen it stands at its field and never over it or its
// label; on a phone it is a sheet at the bottom. A tap beside it closes it and nothing else (../tap-outside.ts), Back and
// Escape too. It sits on the page, not in the part that has the field, so nothing cuts it off.

import { css, html, LitElement, nothing, unsafeCSS } from "lit";
import { openBackLayer } from "../back-stack.ts";
import { defineElement } from "../define.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { PHONE_MAX_PX } from "../phone.ts";
import { PULL_BAR, SheetPull } from "../sheet-pull.ts";
import { tokens } from "../styles.ts";
import { quietTaps, tapOutside } from "../tap-outside.ts";
import type { HomeAssistant } from "../types.ts";
import { uiIcon } from "../ui-icons.ts";
import { dress } from "./ask-dialog.ts";
import { ICON, icon } from "./view-icons.ts";

export interface ChoiceRow {
  option: HTMLOptionElement;
  text: string;
  off: boolean;
  on: boolean;
}
export interface ChoiceGroup {
  name: string;
  rows: ChoiceRow[];
}
type Box = Pick<DOMRect, "left" | "top" | "right" | "bottom">;
export interface ListPlace {
  left: number;
  width: number;
  /** From the top of the window down, or … */
  top?: number;
  /** … from its lower edge up. */
  bottom?: number;
  max: number;
}

/** From so many rows on there is a search. */
export const SEARCH_FROM = 12;
const EDGE = 8;
const GAP = 6;
/** Less room than this at the field: a sheet at the bottom shows more. */
const LOW = 220;

/** The rows of a field by their groups, as they are now. */
export function choicesOf(field: HTMLSelectElement): ChoiceGroup[] {
  const out: ChoiceGroup[] = [];
  let last: Element | null | undefined;
  for (const option of field.options) {
    if (option.hidden) continue;
    const group = option.parentElement?.tagName === "OPTGROUP" ? option.parentElement : null;
    if (!out.length || group !== last) out.push({ name: (group as HTMLOptGroupElement | null)?.label ?? "", rows: [] });
    last = group;
    out[out.length - 1]!.rows.push({ option, text: option.label || option.text, off: option.disabled || !!(group as HTMLOptGroupElement | null)?.disabled, on: option.index === field.selectedIndex });
  }
  return out;
}

/** What is left of the rows with these words in them (or in the name of their group). */
export function findChoices(groups: readonly ChoiceGroup[], q: string): ChoiceGroup[] {
  const words = q.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...groups];
  return groups.map((g) => ({ ...g, rows: g.rows.filter((r) => words.every((w) => `${r.text} ${g.name}`.toLocaleLowerCase().includes(w))) })).filter((g) => g.rows.length);
}

/** Where a list `want` px high stands at its field: below it, or above it and the name over it. Null: no room, a sheet. */
export function placeList(field: Box, name: Box | null, view: { w: number; h: number; top?: number; bottom?: number }, want: number): ListPlace | null {
  if (view.w <= PHONE_MAX_PX) return null;
  const width = Math.min(Math.max(field.right - field.left, 280), 440, view.w - 2 * EDGE);
  // at its start, or where that does not fit at its end
  const left = Math.max(EDGE, field.left + width <= view.w - EDGE ? field.left : field.right - width);
  const top = name && name.bottom <= field.top + 2 && name.right > left && name.left < left + width ? name.top : field.top;
  const below = view.h - (view.bottom ?? 0) - EDGE - field.bottom - GAP;
  const above = top - GAP - EDGE - (view.top ?? 0);
  if (below >= Math.min(want, 300) || (below >= above && below >= LOW)) return { left, width, top: field.bottom + GAP, max: below };
  if (above >= LOW) return { left, width, bottom: view.h - top + GAP, max: above };
  return null;
}

/** What stands before a field in its label, also when both are in a row of their own there. */
function* before(label: Node, field: Node): Generator<Node> {
  for (const n of label.childNodes) {
    if (n === field) return;
    if (n.contains(field)) return yield* before(n, field);
    yield n;
  }
}

/** What names a field: the words of its <label> that stand before it, else its own label. */
export function nameOf(field: HTMLSelectElement): { text: string; at: Pick<Element, "getBoundingClientRect"> | null } {
  const own = field.getAttribute("aria-label") || "";
  const label = field.labels?.[0];
  let at: Pick<Element, "getBoundingClientRect"> | null = null;
  let words = "";
  if (label && !label.contains(field)) [at, words] = [label, label.textContent?.trim() ?? ""];
  else if (label)
    for (const n of before(label, field)) {
      // 3: words without an element around them; 8 (a comment) are Lit's own marks
      if (n.nodeType === 8 || !(words = n.textContent?.trim() ?? "")) continue;
      if (n.nodeType === 3) (at = document.createRange()), (at as Range).selectNodeContents(n);
      else at = n as Element;
      break;
    }
  return { text: own || words || field.title || "", at };
}

/** The one that is open: there is never a second. */
let shown: Fp3dChoiceList | null = null;

export class Fp3dChoiceList extends LitElement {
  static properties = { _q: { state: true }, _at: { state: true }, _place: { state: true } };
  /** The search. */
  private declare _q: string;
  /** The row the keys stand on. */
  private declare _at: number;
  private declare _place: ListPlace | null;

  private field!: HTMLSelectElement;
  private groups: ChoiceGroup[] = [];
  private title_ = "";
  private safe = { top: 0, bottom: 0 };
  private nameAt: ReturnType<typeof nameOf>["at"] = null;
  private many = false;
  private readonly undo: (() => void)[] = [];
  private typed = { text: "", at: 0 };
  private readonly puller = new SheetPull({ close: () => this.close(), veil: () => this.renderRoot.querySelector<HTMLElement>(".veil") });

  constructor() {
    super();
    this._q = "";
    this._at = 0;
    this._place = null;
  }

  private t(key: I18nKey): string {
    return translate({ language: (globalThis as { __home3dShown?: string }).__home3dShown } as HomeAssistant, key);
  }

  /** Opens at this field; a second time at the same one it closes. */
  show(field: HTMLSelectElement): void {
    const same = shown?.field === field;
    shown?.close();
    if (same || !field.isConnected || field.disabled) return;
    shown = this;
    this.field = field;
    this.groups = choicesOf(field);
    const rows = this.rows;
    this.many = rows.length >= SEARCH_FROM;
    this._at = Math.max(0, rows.findIndex((r) => r.on));
    const name = nameOf(field);
    this.title_ = name.text;
    this.nameAt = name.at;
    dress(this, field);
    // a style of one's own has colours of its own
    const look = getComputedStyle(field);
    for (const c of ["chrome-solid", "text", "muted", "accent", "line", "shadow", "font", "primary", "primary-text"]) {
      const v = look.getPropertyValue(`--fp3d-${c}`).trim();
      if (v) this.style.setProperty(`--fp3d-${c}`, v);
    }
    // Home Assistant's app: how much of the window the phone's own bars cover
    this.safe = { top: parseFloat(look.getPropertyValue("--safe-area-inset-top")) || 0, bottom: parseFloat(look.getPropertyValue("--safe-area-inset-bottom")) || 0 };
    this.style.setProperty("--safe", `${this.safe.bottom}px`);
    // the height it wants, before it is drawn: so it is at its place from the first picture on
    this.want = rows.length * 48 + this.groups.filter((g) => g.name).length * 34 + (this.many ? 116 : 60);
    this.place();
    let full: Element | null = document.fullscreenElement;
    while (full?.shadowRoot?.fullscreenElement) full = full.shadowRoot.fullscreenElement;
    this.host(field, full).append(this);
    field.setAttribute("aria-expanded", "true");
    const follow = () => {
      const at = this.field.isConnected ? this.field.getClientRects()[0] : undefined;
      // its field is gone, or has scrolled out of sight
      if (at && at.bottom > 0 && at.top < innerHeight) this.place();
      else this.close();
    };
    const scrolled = (e: Event) => !e.composedPath().includes(this) && follow();
    const seen = window.visualViewport;
    window.addEventListener("resize", follow);
    // a page that scrolls in a part of ours is heard in that part alone
    const roots: EventTarget[] = [window];
    for (let n = field.getRootNode(); n instanceof ShadowRoot; n = n.host.getRootNode()) roots.push(n);
    for (const n of roots) n.addEventListener("scroll", scrolled, true);
    seen?.addEventListener("resize", follow);
    this.undo.push(
      openBackLayer(() => this.close(), "choice:list"),
      tapOutside(
        () => [this.box ?? this, this.field],
        () => this.close(),
      ),
      () => (window.removeEventListener("resize", follow), roots.forEach((n) => n.removeEventListener("scroll", scrolled, true)), seen?.removeEventListener("resize", follow)),
    );
  }

  /** Where it is put: in the dialog of the browser's own kind the field is in (everything beside one is dead), else on the page. */
  private host(field: Element, full: Element | null): Element {
    for (let n: Node | null = field; n; n = n.parentNode ?? (n as ShadowRoot).host ?? null) if ((n as Element).tagName === "DIALOG" && (n as Element).matches(":modal")) return n as Element;
    return full ?? document.body;
  }

  close(): void {
    if (shown === this) shown = null;
    for (const u of this.undo.splice(0)) u();
    this.field?.removeAttribute("aria-expanded");
    const had = !!this.shadowRoot?.activeElement;
    this.remove();
    if (had && this.field.isConnected) this.field.focus({ preventScroll: true });
  }

  private get box(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>(".box") ?? null;
  }

  private want = 0;
  private place(): void {
    const next = placeList(this.field.getBoundingClientRect(), this.nameAt?.getBoundingClientRect() ?? null, { w: innerWidth, h: window.visualViewport?.height ?? innerHeight, ...this.safe }, this.want);
    if (JSON.stringify(next) !== JSON.stringify(this._place)) this._place = next;
    // a phone's keyboard: the sheet stands on it
    const v = window.visualViewport;
    this.style.setProperty("--kb", `${v ? Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)) : 0}px`);
  }

  private get rows(): ChoiceRow[] {
    return findChoices(this.groups, this._q).flatMap((g) => g.rows);
  }

  protected firstUpdated(): void {
    // a search on a touch screen brings the keyboard up: only when one asks for it
    const field = this.many && matchMedia("(pointer: fine)").matches ? ".find input" : ".list";
    this.renderRoot.querySelector<HTMLElement>(field)?.focus({ preventScroll: true });
    this.renderRoot.querySelector(".row.on")?.scrollIntoView({ block: "center" });
  }

  protected updated(changed: Map<string, unknown>): void {
    this.puller.attach(this._place ? null : this.box);
    if (changed.has("_at") && changed.get("_at") !== undefined) this.renderRoot.querySelector(".row.at")?.scrollIntoView({ block: "nearest" });
  }

  private pick(row: ChoiceRow | undefined): void {
    if (!row || row.off) return;
    const { field } = this;
    const { option } = row;
    this.close();
    quietTaps();
    // the form may have drawn its rows again meanwhile
    const at = option.isConnected && option.closest("select") === field ? option.index : [...field.options].findIndex((o) => o.value === option.value);
    if (at < 0 || at === field.selectedIndex) return;
    field.selectedIndex = at;
    field.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
  }

  private key(e: KeyboardEvent): void {
    // nothing below hears a key meanwhile
    e.stopPropagation();
    const rows = this.rows;
    const typing = (e.composedPath()[0] as Element).tagName === "INPUT";
    const last = rows.length - 1;
    const to = { ArrowDown: this._at + 1, ArrowUp: this._at - 1, PageDown: this._at + 8, PageUp: this._at - 8, ...(typing ? {} : { Home: 0, End: last }) }[e.key];
    if (to !== undefined) this._at = Math.max(0, Math.min(last, to));
    else if (e.key === "Enter" || (e.key === " " && !typing)) {
      if ((e.composedPath()[0] as Element).tagName === "BUTTON" && !(e.composedPath()[0] as Element).classList.contains("row")) return;
      this.pick(rows[this._at]);
    } else if (e.key === "Escape" || (e.key === "ArrowLeft" && e.altKey)) this.close();
    else if (e.key === "Tab") {
      // the search, the rows and the ✕ in a ring
      const ring = [...this.renderRoot.querySelectorAll<HTMLElement>(".find input, .list, .x")];
      const now = ring.indexOf(this.shadowRoot!.activeElement as HTMLElement);
      ring[(now + (e.shiftKey ? ring.length - 1 : 1)) % ring.length]?.focus();
    } else if (!typing && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // a letter: into the search, else to the next row that begins so
      if (this.many) return this.renderRoot.querySelector<HTMLElement>(".find input")?.focus();
      const now = Date.now();
      this.typed = { text: (now - this.typed.at < 800 ? this.typed.text : "") + e.key.toLocaleLowerCase(), at: now };
      const hit = rows.findIndex((r) => r.text.toLocaleLowerCase().startsWith(this.typed.text));
      if (hit >= 0) this._at = hit;
    } else return;
    e.preventDefault();
  }

  protected render() {
    const p = this._place;
    const groups = findChoices(this.groups, this._q);
    const label = this.title_ || this.t("choice_pick");
    let i = 0;
    const row = (r: ChoiceRow) => {
      const at = i++;
      return html`<div id=${`r${at}`} class="row ${r.on ? "on" : ""} ${at === this._at ? "at" : ""}" role="option" aria-selected=${r.on ? "true" : "false"} aria-disabled=${r.off ? "true" : nothing} @click=${() => this.pick(r)}><span>${r.text || "–"}</span>${r.on ? icon(ICON.check, 20) : nothing}</div>`;
    };
    const place = p ? `left:${p.left}px;width:${p.width}px;max-height:${Math.min(p.max, 520)}px;${p.top !== undefined ? `top:${p.top}px` : `bottom:${p.bottom}px`}` : "";
    return html`${p ? nothing : html`<div class="veil"></div>`}
      <div class="box ${p ? "at-field" : "sheet"}" role="dialog" aria-label=${label} style=${place} @keydown=${this.key}>
        <div class="head" data-pull>
          <i aria-hidden="true"></i>
          <b>${label}</b>
          <button class="x" aria-label=${this.t("close")} title=${this.t("close")} @click=${() => (quietTaps(), this.close())}>${uiIcon("x")}</button>
        </div>
        ${this.many
          ? html`<div class="find"><input type="search" role="combobox" aria-expanded="true" aria-controls="list" aria-activedescendant=${`r${this._at}`} aria-label=${this.t("multi_search")} placeholder=${this.t("multi_search")} .value=${this._q} @input=${(e: Event) => ((this._q = (e.target as HTMLInputElement).value), (this._at = 0))} /></div>`
          : nothing}
        <div class="list" id="list" role="listbox" tabindex="0" aria-label=${label} aria-activedescendant=${`r${this._at}`}>
          ${groups.map((g) => (g.name ? html`<div role="group" aria-label=${g.name}><h4 aria-hidden="true">${g.name}</h4>${g.rows.map(row)}</div>` : g.rows.map(row)))}
          ${groups.length ? nothing : html`<p role="status">${this.t("multi_none")}</p>`}
        </div>
      </div>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        position: fixed;
        inset: 0;
        z-index: 10001;
        pointer-events: none;
        font: 400 1rem/1.3 var(--fp3d-font);
        color: var(--fp3d-text);
      }
      .veil {
        position: absolute;
        inset: 0;
        background: rgba(0, 0, 0, 0.45);
        pointer-events: auto;
        animation: dim 160ms ease-out;
      }
      .box {
        position: absolute;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        overflow: hidden;
        border: 1px solid var(--fp3d-line);
        border-radius: 18px;
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
        pointer-events: auto;
      }
      .at-field {
        animation: dim 110ms ease-out;
      }
      .sheet {
        inset-inline: 0;
        bottom: 0;
        max-width: 640px;
        margin-inline: auto;
        max-height: calc(100% - var(--kb, 0px) - 56px);
        padding-bottom: calc(6px + max(var(--kb, 0px), var(--safe, 0px), env(safe-area-inset-bottom, 0px)));
        border-width: 1px 0 0;
        border-radius: 24px 24px 0 0;
        animation: up 200ms cubic-bezier(0.2, 0.8, 0.3, 1);
      }
      .head {
        position: relative;
        flex: none;
        display: flex;
        align-items: center;
        min-height: 48px;
        padding-inline: 18px 4px;
      }
      .sheet .head {
        min-height: 56px;
        padding-top: 8px;
        padding-inline: 22px 10px;
        touch-action: none;
      }
      .head i {
        display: none;
        position: absolute;
        top: 7px;
        left: calc(50% - 20px);
        ${unsafeCSS(PULL_BAR)}
      }
      .sheet .head i {
        display: block;
      }
      .head b {
        flex: 1;
        min-width: 0;
        font-size: 0.9375rem;
        font-weight: 600;
        color: var(--fp3d-muted);
      }
      .sheet .head b {
        font: 700 1.1875rem/1.2 var(--fp3d-title-font);
        color: var(--fp3d-text);
      }
      .x {
        flex: none;
        width: 44px;
        height: 44px;
        display: grid;
        place-items: center;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: none;
        color: inherit;
        cursor: pointer;
      }
      .x svg {
        width: 18px;
        height: 18px;
      }
      .find {
        flex: none;
        padding: 0 10px 8px;
      }
      input {
        width: 100%;
        height: 48px;
        box-sizing: border-box;
        padding: 0 16px;
        border: 1px solid var(--fp3d-line);
        border-radius: 14px;
        background: color-mix(in srgb, var(--fp3d-text) 7%, transparent);
        color: inherit;
        font: inherit;
      }
      .list {
        min-height: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        padding: 0 6px 6px;
        outline: none;
      }
      h4 {
        margin: 0;
        padding: 12px 12px 4px;
        font: 600 0.875rem/1.3 var(--fp3d-font);
        color: var(--fp3d-muted);
      }
      .row {
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 48px;
        padding: 6px 12px;
        box-sizing: border-box;
        border-radius: 13px;
        cursor: pointer;
        overflow-wrap: anywhere;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
        user-select: none;
      }
      .row span {
        flex: 1;
        min-width: 0;
      }
      .row svg {
        flex: none;
        width: 20px;
        height: 20px;
        color: var(--fp3d-accent);
      }
      .on {
        font-weight: 650;
        background: color-mix(in srgb, var(--fp3d-accent) 15%, transparent);
      }
      .list:focus-visible .at,
      .find:focus-within + .list .at {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -2px;
      }
      .row[aria-disabled] {
        opacity: 0.45;
        cursor: default;
      }
      p {
        margin: 0;
        padding: 14px 12px;
        color: var(--fp3d-muted);
      }
      .x:focus-visible,
      input:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -2px;
      }
      @media (hover: hover) {
        .x:hover,
        .row:not(.on):hover {
          background: color-mix(in srgb, var(--fp3d-text) 9%, transparent);
        }
      }
      @keyframes up {
        from {
          transform: translateY(48px);
          opacity: 0;
        }
      }
      @keyframes dim {
        from {
          opacity: 0;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .veil,
        .box {
          animation: none;
        }
      }
    `,
  ];
}

defineElement("h3d-choice-list", Fp3dChoiceList);
