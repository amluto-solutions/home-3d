// The power flow over the picture (#871): the names and watts at the cables' ends, and the key with the sources, where the
// heat map has its colour scale. A chunk of its own, loaded when the flow is switched on. What is said and where it stands
// comes from flow-view.ts; the cables are the viewer's (flow-cables.ts).
//
//   <h3d-flow-key .hass .rows .gap .unset .phone .off .edit>     flow-off · flow-power (the sheet "Power now") · flow-setup
//   <h3d-flow-layer .hass .points .floorId .roomId .cables .plan .free .kwh .over>     the view places its points: place(i, x, y, on)
//   <h3d-flow-board .hass .board .over>     sheet-close: what comes into a board and what goes out, on a phone

import { css, html, LitElement, nothing, svg } from "lit";
import { BackLayers, navHosted } from "../back-stack.ts";
import { defineElement } from "../define.ts";
import { getPref, setPref } from "../device-prefs.ts";
import { tone } from "../flow-colors.ts";
import { comesIn, leader, namedUsers, passedOver, placeWell, placing, SURE, type Placed, type BoardRow, type FlowGap, type FlowPoint, type KeyRow, type LabelWish, type Rect } from "../flow-view.ts";
import { formatPower } from "../format-power.ts";
import { formatNumber, translate, type I18nKey } from "../i18n.ts";
import { frameCss, frameHead, SheetFrame } from "../sheet-frame.ts";
import { tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import type { CableLine } from "../viewer/flow-style.ts";

const ICON: Record<KeyRow["source"], unknown> = {
  gas: svg`<path d="M12 2.8c.6 3.4 5.6 5.6 5.6 11a5.6 5.6 0 0 1-11.2 0c0-2.4 1.2-3.9 2.4-5 .2 1.6.9 2.4 1.7 2.7C10.2 8.6 10.7 5.2 12 2.8Z"/>`,
  water: svg`<path d="M12 3c3.4 4.2 5.8 7.2 5.8 10.7a5.8 5.8 0 0 1-11.6 0C6.2 10.2 8.6 7.2 12 3Z"/>`,
  house: svg`<path d="M4 11.5 12 5l8 6.5M6.5 10v9h11v-9"/>`,
  solar: svg`<circle cx="12" cy="12" r="4.4" fill="currentColor"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/>`,
  battery: svg`<rect x="6" y="5" width="12" height="16.5" rx="2.4"/><path d="M10 2.6h4"/><path d="M12.8 8.6 9.6 13.6h4.6l-3 4.6"/>`,
  grid: svg`<path d="M8.4 21.5 11 3h2l2.6 18.5M4.5 8.5h15M6.5 13.5h11M9.6 13.5l5.6 8M14.4 13.5l-5.6 8M10.3 8.5l4 5M13.7 8.5l-4 5"/>`,
};
const icon = (s: KeyRow["source"], size: number) => html`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[s]}</svg>`;

const BOARD = html`<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><rect x="4" y="3" width="16" height="18" rx="2.4" /><path d="M8 8.5v4M12 8.5v4M16 8.5v4M8 17h8" /></svg>`;
const ARROW = html`<svg class="way" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 12h17M13.5 5l7 7-7 7" /></svg>`;
const CROSS = html`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>`;

/** The consumer units whose "not connected yet" was closed here: it does not come back for them. */
const HID = "flow_unset_seen";
const seenUnits = (): string[] => {
  try {
    return JSON.parse(getPref(HID) ?? "[]") as string[];
  } catch {
    return [];
  }
};

export class Fp3dFlowKey extends LitElement {
  static properties = { hass: { attribute: false }, rows: { attribute: false }, gap: { attribute: false }, unset: { attribute: false }, off: { type: Boolean }, edit: { type: Boolean }, none: { type: Boolean }, phone: { type: Boolean, reflect: true }, _seen: { state: true } };
  declare hass: HomeAssistant | undefined;
  declare rows: readonly KeyRow[];
  /** What is missing before anything can flow. */
  declare gap: FlowGap | null;
  /** Consumer units nobody has said yet what feeds them. */
  declare unset: readonly { id: string; name: string }[];
  private declare _seen: readonly string[];
  /** It can be switched off here (a dashboard card may show it always). */
  declare off: boolean;
  /** The open floor has no power to show. */
  declare none: boolean;
  /** This user may change the plan. */
  declare edit: boolean;
  declare phone: boolean;

  constructor() {
    super();
    this.rows = [];
    this.gap = null;
    this.unset = [];
    this._seen = seenUnits();
    this.off = this.edit = this.none = this.phone = false;
  }

  private tell(type: string, detail?: string): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  /** Its lower edge, for what stands under it in the panel: it has one row or two. */
  private size: ResizeObserver | undefined;

  connectedCallback(): void {
    super.connectedCallback();
    this.size ??= new ResizeObserver(() => this.tell("flow-key-foot", `${Math.round(this.getBoundingClientRect().bottom)}`));
    this.size.observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.size?.disconnect();
  }

  private hideUnset(): void {
    this._seen = [...new Set([...this._seen, ...this.unset.map((u) => u.id)])];
    setPref(HID, JSON.stringify(this._seen));
  }

  protected render() {
    const hass = this.hass;
    if (!hass) return nothing;
    const t = (k: I18nKey, v?: Record<string, string | number>) => translate(hass, k, v);
    const off = this.off ? html`<button type="button" class="off" title=${t("flow_close")} aria-label=${t("flow_close")} @click=${() => this.tell("flow-off")}>${CROSS}</button>` : nothing;
    if (this.gap)
      return html`<div class="plate" role="status"><span class="gap"><b>${t("flows")}</b><span>${t(this.gap === "meter" ? "flow_no_meter" : "flow_no_sensor")}</span>
        ${this.edit ? html`<button type="button" class="do" @click=${() => this.tell("flow-setup", this.gap === "meter" ? "board" : undefined)}>${t(this.gap === "meter" ? "flow_add_meter" : "flow_add_sensor")}</button>` : nothing}</span>${off}</div>`;
    const watts = (r: KeyRow) => (r.text !== undefined ? r.text : r.watts !== null ? formatPower(hass, r.watts) : r.soc !== null && !r.why ? `${Math.round(r.soc)} %` : r.why && !this.phone ? r.why : NONE);
    const charge = (r: KeyRow) => (r.soc !== null && (r.watts !== null || (r.why && !this.phone)) ? `${Math.round(r.soc)} %` : "");
    return html`<div class="plate">
      <button type="button" class="body" aria-haspopup="dialog" aria-label=${`${t("flows")}. ${this.rows.map((r) => [r.label, r.text === undefined && r.watts === null && (r.why || r.soc === null) ? "" : watts(r), r.soc === null ? "" : r.why || charge(r) ? `${Math.round(r.soc)} %` : "", r.why].filter(Boolean).join(" ")).join(", ")}. ${t("power_users")}`} @click=${() => this.tell("flow-power")}>
        <span class="rows">${this.rows.map(
          (r) => html`<span class="row ${r.source === "house" ? "house" : ""} ${r.on ? (r.takes ? "takes" : "") : "rest"}" title=${r.why ? `${r.label}: ${r.why}` : nothing} style=${`--tone:${r.source === "house" ? "var(--fp3d-text)" : tone(r.source)}`}>
            <i>${icon(r.source, 16)}</i><span class="l">${(this.phone && r.short) || r.label}</span><b>${watts(r)}${charge(r) ? html`<small>${charge(r)}</small>` : nothing}${r.note && !this.phone ? html`<small>${r.why}</small>` : nothing}</b>
          </span>`,
        )}</span>${this.phone ? this.rows.map((r) => (r.note ? html`<span class="note">${r.note}</span>` : nothing)) : nothing}
      </button>${off}
    </div>
    ${this.none ? html`<div class="plate hint" role="status"><span>${t("flow_floor_none")}</span></div>` : nothing}
    ${this.edit && this.unset.some((u) => !this._seen.includes(u.id))
      ? html`<div class="plate hint"><span>${t("flow_unset", { name: this.unset.map((u) => u.name).join(", ") })}</span><button type="button" class="set" @click=${() => this.tell("flow-setup")}>${t("flow_set_up")}</button><button type="button" class="off" title=${t("flow_dismiss")} aria-label=${t("flow_dismiss")} @click=${() => this.hideUnset()}>${CROSS}</button></div>`
      : nothing}`;
  }

  static styles = css`
    :host {
      display: block;
      pointer-events: none;
      font: 500 min(0.8125rem, 20px) / 1.25 var(--fp3d-font);
      color: var(--fp3d-text);
    }
    .plate {
      pointer-events: auto;
      display: flex;
      align-items: stretch;
      width: max-content;
      max-width: 100%;
      box-sizing: border-box;
      border-radius: 14px;
      background: var(--fp3d-chrome-solid);
      box-shadow: var(--fp3d-shadow);
    }
    :host([phone]) .plate {
      width: 100%;
    }
    .hint {
      margin-top: 6px;
      align-items: center;
      color: var(--fp3d-muted);
    }
    .hint span {
      flex: 1;
      min-width: 0;
      padding: 6px 4px 6px 12px;
    }
    .hint span:last-child {
      padding: 9px 12px;
    }
    .set {
      min-height: 44px;
      padding: 0 12px;
      font-weight: 650;
      color: var(--fp3d-text);
    }
    button {
      font: inherit;
      color: inherit;
      border: 0;
      background: none;
      cursor: pointer;
      border-radius: 14px;
    }
    button:focus-visible {
      outline: 2px solid var(--fp3d-accent);
      outline-offset: -2px;
    }
    .body {
      flex: 1 1 auto;
      min-width: 0;
      padding: 8px 12px;
      text-align: start;
    }
    .rows {
      display: flex;
      gap: 6px 18px;
      align-items: stretch;
      height: 100%;
    }
    :host([phone]) .body {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding-inline: 10px 8px;
    }
    /* each is at least as wide as its longest word and its figure; what finds no room goes on a line of its own */
    :host([phone]) .rows {
      flex: 1 0 auto;
      height: auto;
      flex-wrap: wrap;
      gap: 6px 8px;
    }
    .note {
      font-size: min(0.75rem, 18px);
      color: var(--fp3d-muted);
    }
    .row {
      flex: 1 1 0;
      min-width: 0;
      display: grid;
      grid-template-columns: auto 1fr;
      /* the figures stand on one line, however many lines their words need */
      grid-template-rows: 1fr auto;
      align-items: center;
      gap: 1px 7px;
    }
    :host(:not([phone])) .row {
      flex: none;
    }
    :host([phone]) .row {
      flex: 1 1 auto;
      width: min-content;
      min-width: min-content;
    }
    i {
      grid-row: 1 / 3;
      display: grid;
      place-items: center;
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: var(--tone);
      color: #0b1020;
    }
    .house i {
      color: var(--fp3d-chrome-solid);
    }
    .takes i {
      background: none;
      box-shadow: inset 0 0 0 2px var(--tone);
      color: var(--fp3d-text);
    }
    .rest i {
      background: color-mix(in srgb, var(--tone) 34%, var(--fp3d-chrome-solid));
      color: var(--fp3d-text);
    }
    .l {
      align-self: end;
      font-size: min(0.75rem, 18px);
      line-height: 1.15;
      color: var(--fp3d-muted);
      word-break: keep-all;
    }
    .row b {
      font-weight: 700;
      font-size: min(0.9375rem, 22px);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .rest b {
      font-weight: 500;
      color: var(--fp3d-muted);
    }
    small {
      margin-inline-start: 5px;
      font-size: min(0.75rem, 18px);
      font-weight: 500;
      color: var(--fp3d-muted);
    }
    /* a narrow phone: the charge has no room beside the watts; the bar at the foot tells it */
    :host([phone]) small {
      display: none;
    }
    .gap {
      display: grid;
      gap: 6px;
      padding: 10px 14px;
      max-width: 19em;
    }
    :host([phone]) .gap {
      flex: 1;
      max-width: none;
    }
    .gap > span {
      color: var(--fp3d-muted);
    }
    .do {
      justify-self: start;
      min-height: 44px;
      padding: 0 16px;
      background: var(--fp3d-accent);
      color: var(--fp3d-accent-text);
      font-weight: 650;
    }
    .off {
      flex: none;
      display: grid;
      place-items: center;
      width: 46px;
      min-height: 44px;
      padding: 0;
      border-inline-start: 1px solid var(--fp3d-line);
      border-start-start-radius: 0;
      border-end-start-radius: 0;
    }
    /* a closed fold: everything a little closer */
    @media (max-width: 370px) {
      :host([phone]) .body {
        padding-inline: 9px 6px;
      }
      :host([phone]) .rows {
        gap: 6px;
      }
      :host([phone]) .row {
        gap: 1px 5px;
      }
      :host([phone]) i {
        width: 22px;
        height: 22px;
      }
      :host([phone]) .row b {
        font-size: 0.875rem;
      }
      .off {
        width: 44px;
      }
    }
    @media (hover: hover) {
      .body:hover,
      .off:hover {
        background: color-mix(in srgb, var(--fp3d-text) 9%, transparent);
      }
    }
  `;
}

/** Beside a source whose watts nobody knows. */
const NONE = "–";
const figure = (hass: HomeAssistant, x: BoardRow) => (x.watts ? formatPower(hass, x.watts) : NONE);

type Board = Extract<FlowPoint, { kind: "board" }>;
/** Nothing is known to run through a board, and a source on it tells nothing: that is no 0 W. */
const through = (hass: HomeAssistant, p: FlowPoint): string => (p.kind === "board" && !p.watts && p.from.some((x) => !x.watts) ? NONE : formatPower(hass, p.watts));
/** A board's two lists, the ones that have something. */
const boardParts = (p: Board) => ([["flow_from", p.from], ["flow_to", p.to]] as [I18nKey, readonly BoardRow[]][]).filter(([, rows]) => rows.length);

/** A board's list on a phone: a sheet from the bottom like every other. */
export class Fp3dFlowBoard extends LitElement {
  static properties = { hass: { attribute: false }, board: { attribute: false }, over: { attribute: false } };
  declare hass: HomeAssistant | undefined;
  declare board: Board | null;
  declare over: (() => Iterable<Element | null | undefined>) | null;

  constructor() {
    super();
    this.board = this.over = null;
    new SheetFrame(this, () => this.close());
  }

  private close(): void {
    this.dispatchEvent(new CustomEvent("sheet-close"));
  }

  protected firstUpdated(): void {
    this.renderRoot.querySelector<HTMLElement>(".box")?.focus({ preventScroll: true });
  }

  protected render() {
    const [hass, p] = [this.hass, this.board];
    if (!hass || !p) return nothing;
    const t = (k: I18nKey) => translate(hass, k);
    return html`<div class="box" role="dialog" tabindex="-1" aria-label=${p.name}>
      ${frameHead({ icon: BOARD, on: true, name: p.name, line: through(hass, p), close: t("close"), onClose: () => this.close() })}
      <div class="body">${boardParts(p).map(([k, rows]) => html`<h3>${t(k)}</h3><ul>${rows.map((x) => html`<li><span>${x.name}</span><b>${figure(hass, x)}</b></li>`)}</ul>`)}</div>
    </div>`;
  }

  static styles = [
    tokens,
    frameCss,
    css`
      .body {
        min-height: 0;
        overflow: hidden auto;
        overscroll-behavior: contain;
        padding-bottom: 12px;
      }
      h3 {
        margin: 4px 0 2px;
        font-size: 0.9375rem;
        font-weight: 650;
        color: var(--fp3d-muted);
      }
      ul {
        list-style: none;
        margin: 0 0 10px;
        padding: 0;
      }
      li {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        min-height: 40px;
      }
      li span {
        min-width: 0;
        overflow-wrap: anywhere;
      }
      b {
        font-weight: 650;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
    `,
  ];
}

/** An arrow in the middle of every stretch that has room for one (px), the way the power goes. */
const ARROW_LEAST = 34;
function arrows(lines: readonly CableLine[]): string {
  return lines
    .flatMap((l) => {
      const [dx, dy] = [l.x1 - l.x0, l.y1 - l.y0];
      const long = Math.hypot(dx, dy);
      if (long < ARROW_LEAST) return [];
      const size = Math.max(4, Math.min(8, l.half * 1.1));
      const [ux, uy] = [(dx / long) * size, (dy / long) * size];
      const [x, y] = [(l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2];
      const p = (a: number, b: number) => `${(x + a * ux - b * uy).toFixed(1)} ${(y + a * uy + b * ux).toFixed(1)}`;
      return [`M${p(1, 0)}L${p(-0.7, 0.9)}L${p(-0.7, -0.9)}Z`];
    })
    .join("");
}

/** Where the grid's cable comes into the picture its dot stands this far in (px). */
const SIGHT = 12;
/** Half of a right angle. */
const EIGHTH = Math.PI / 4;
/** Round a board labels keep so far off (px). */
const JOINT = 6;
/** From this width on (px) the whole house names more. */
const WIDE = 700;
const RECTS_MS = 400;
/** The picture stands when nothing moved for so long (ms). */
const REST_MS = 160;
/** A point that moved less than this (px) since the labels were placed keeps its label: the house comes to rest slowly. */
const TAIL = 4;
/** A house that turns by itself has its labels placed again after so long (ms), and for the first time after so long. */
const TURNS_MS = 4000;
const FIRST_MS = 1000;
/** A label that has to move glides to its new place (ms). */
const GLIDE_MS = 200;
/** Less than this (px) is no movement. */
const STILL = 0.25;
/** So long (ms) the search for the best places works before it lets others go first. */
const STEP_MS = 6;
/** What a finger needs (px). */
const TOUCH = 44;

interface Beside {
  dx: number;
  dy: number;
  w: number;
  h: number;
  cost: number;
}

export class Fp3dFlowLayer extends LitElement {
  static properties = { hass: { attribute: false }, points: { attribute: false }, floorId: { attribute: false }, roomId: { attribute: false }, free: { attribute: false }, kwh: { attribute: false }, over: { attribute: false }, cables: { attribute: false }, plan: { type: Boolean }, sheet: { type: Boolean, reflect: true }, _open: { state: true } };
  declare hass: HomeAssistant | undefined;
  declare points: readonly FlowPoint[];
  declare floorId: string | null;
  declare roomId: string | null;
  /** What the page's rows cover of the picture. */
  declare free: { top: number; right: number; bottom: number; left: number } | null;
  /** Today's kWh by user. */
  declare kwh: ReadonlyMap<string, number> | null;
  /** What else stands over the picture. */
  declare over: (() => Iterable<Element | null | undefined>) | null;
  /** Where the cables run on the picture now: the labels keep off them. */
  declare cables: (() => readonly CableLine[]) | null;
  /** The plan from above: its cables have their arrows here. */
  declare plan: boolean;
  /** A board's list stands at the foot of a phone. */
  declare sheet: boolean;
  private declare _open: string | null;
  private readonly back = new BackLayers("flow-board", navHosted);

  private spots: { x: number; y: number; on: boolean }[] = [];
  private named: string[] = [];
  private ways = new Map<string, number>();
  /** The labels, dots, touch places and lines by what they belong to, and how large each label is. */
  private tags = new Map<string, { el: HTMLElement; w: number; h: number }>();
  private lines = new Map<string, SVGPathElement>();
  private ends = new Map<number, HTMLElement>();
  private dots = new Map<number, SVGElement>();
  private index = new Map<string, number>();
  private rects: { at: number; list: Rect[]; sum: string } = { at: -1e9, list: [], sum: "" };
  /** The part of the picture that is free for labels, as it was measured last. */
  private area: Rect = { left: 0, top: 0, right: 0, bottom: 0 };
  private rest: ReturnType<typeof setTimeout> | undefined;
  private again: ReturnType<typeof setTimeout> | undefined;
  /** The labels that chose their place first. */
  private ahead: readonly string[] = [];
  /** Where each label stands beside its point, from when the picture stood still, and what that place cost. */
  private beside = new Map<string, Beside>();
  /** The same from before a list was opened, and once it is closed: all go back there. */
  private prior: Map<string, Beside> | null = null;
  private home: Map<string, Beside> | null = null;
  /** The labels on their way to a new place. */
  private gliding = 0;
  /** Labels that would lie over another while the house turns: they wait until it stands. */
  private hid = new Set<string>();
  /** Since when the house turns (ms), 0: it stands. */
  private turning = 0;
  /** Which search for places is the last one. */
  private search = 0;
  /** What was tapped to open the list: the focus goes back there. */
  private opener: string | null = null;
  /** Big users that had to give way to smaller ones: they choose first. */
  private first = new Set<string>();

  constructor() {
    super();
    this.points = [];
    this.floorId = this.roomId = null;
    this.free = null;
    this.kwh = null;
    this.over = this.cables = null;
    this.plan = this.sheet = false;
    this._open = null;
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.again);
    clearTimeout(this.rest);
    cancelAnimationFrame(this.gliding);
    this.search++;
    for (const name of ["board", "spot"]) this.back.sync(name, false, () => (this._open = null));
  }

  private get wide(): boolean {
    return this.clientWidth > WIDE;
  }

  /** The open board, where its list is a sheet. */
  private get listed(): Board | null {
    const p = this._open && !this.wide ? this.points.find((x) => x.key === this._open) : null;
    return p?.kind === "board" ? p : null;
  }

  /** Where point `i` is on the picture now. The labels go with their points; places are looked for once the picture stands. */
  place(i: number, x: number, y: number, on: boolean): void {
    const had = this.spots[i];
    if (!had || had.on !== on || Math.abs(had.x - x) > STILL || Math.abs(had.y - y) > STILL) this.moved = true;
    this.spots[i] = { x, y, on };
    if (i !== this.points.length - 1 || !this.moved || !this.hasUpdated) return;
    this.moved = false;
    const now = performance.now();
    this.turning ||= now;
    this.search++;
    cancelAnimationFrame(this.gliding);
    this.follow();
    clearTimeout(this.rest);
    // a view that turns by itself never stands: now and then its labels are placed all the same
    if (now - this.turning > (this.settled ? TURNS_MS : FIRST_MS)) this.settle(true);
    else this.rest = setTimeout(() => this.settle(), REST_MS);
  }
  private moved = false;
  /** The labels have had their places on this floor. */
  private settled = false;

  protected willUpdate(changed: Map<string, unknown>): void {
    if (changed.has("points")) this.spots = this.points.map((p) => this.spots[this.index.get(p.key) ?? -1]!);
    if (changed.has("floorId") || changed.has("roomId")) (this._open = null), this.ways.clear(), (this.prior = null);
    const users = this.points.filter((p): p is Extract<FlowPoint, { kind: "user" }> => p.kind === "user");
    const were = this.named.join();
    this.named = namedUsers(users, { floorId: this.floorId, roomId: this.roomId, wide: this.wide, boards: this.points.some((p) => p.kind === "board" && p.many) }, new Set(this.named));
    if (this.named.join() !== were) this.first.clear();
    this.sheet = !!this.listed;
    // Back and Escape close what was opened here before the whole flow
    this.back.sync("board", this.sheet, () => (this._open = null));
    this.back.sync("spot", !!this._open && !this.sheet, () => (this._open = null));
    // (new readings: every label stays where it is)
    if (changed.has("floorId") || changed.has("roomId")) this.settled = false;
  }

  protected updated(changed: Map<string, unknown>): void {
    const all = <T extends Element>(what: string) => [...this.renderRoot.querySelectorAll<T>(what)];
    this.tags = new Map(all<HTMLElement>("[data-tag]").map((el) => [el.dataset.tag!, { el, w: el.offsetWidth, h: el.offsetHeight }]));
    this.lines = new Map(all<SVGPathElement>("[data-line]").map((el) => [el.dataset.line!, el]));
    this.ends = new Map(all<HTMLElement>("[data-end]").map((el) => [Number(el.dataset.end), el]));
    this.dots = new Map(all<SVGElement>("[data-dot]").map((el) => [Number(el.dataset.dot), el]));
    this.index = new Map(this.points.map((p, i) => [p.key, i]));
    if (changed.has("_open") && changed.get("_open") && !this._open) {
      this.giveFocusBack();
      this.home = this.prior;
      this.prior = null;
    } else if (changed.has("_open") && this._open) this.prior ??= new Map(this.beside);
    this.rects.at = -1e9;
    this.was = "";
    // (new readings while the house turns: its labels go on with their points)
    if (this.turning && this.settled && !changed.has("_open")) return this.follow();
    this.settle(false, changed.has("_open"));
  }

  /** A list that is closed gives the focus to what opened it, unless something else has it by now. */
  private giveFocusBack(): void {
    const key = this.opener;
    this.opener = null;
    const at = (this.getRootNode() as ShadowRoot | Document).activeElement;
    if (!key || (at && at !== this && at !== document.body)) return;
    const el = this.renderRoot.querySelector<HTMLElement>(`[data-from="${CSS.escape(key)}"]:not([hidden])`) ?? this.renderRoot.querySelector<HTMLElement>(`[data-tag="${CSS.escape(key.slice(4))}"]`);
    el?.focus({ preventScroll: true });
  }

  /** What the labels keep clear of, measured now and then: it moves seldom. */
  private taken(): Rect[] {
    const now = performance.now();
    if (now - this.rects.at < RECTS_MS) return this.rects.list;
    const base = this.getBoundingClientRect();
    const root = this.getRootNode() as ShadowRoot | Document;
    const all = [...root.querySelectorAll(".fp3d-corner > *, .fp3d-thumbs, .fp3d-vnav, .fp3d-energy, .fp3d-legend, .fp3d-clock, h3d-room-strip"), ...(this.over?.() ?? [])];
    // what lies over the whole picture is only a frame (the time travel's): its parts count
    const parts = all.flatMap((e) => {
      const r = e?.getBoundingClientRect();
      return e?.shadowRoot && r && r.width > base.width * 0.9 && r.height > base.height * 0.6 ? [...e.shadowRoot.children].filter((x) => x.getBoundingClientRect().height < base.height * 0.6) : [e];
    });
    const list = [...parts, ...this.renderRoot.querySelectorAll("h3d-flow-board")].flatMap((e) => {
      const r = (e?.localName === "h3d-flow-board" ? e.shadowRoot?.querySelector(".box") : e)?.getBoundingClientRect();
      return r && r.width && r.height ? [{ left: r.left - base.left, top: r.top - base.top, right: r.right - base.left, bottom: r.bottom - base.top }] : [];
    });
    const cables = this.cables?.() ?? [];
    const sum = [...list.flatMap((r) => [r.left, r.top, r.right, r.bottom]), ...cables.flatMap((c) => [c.x0, c.y0, c.x1, c.y1, c.half])].map(Math.round).join();
    this.rects = { at: now, list, sum };
    return list;
  }

  /** What the last look was made of: a picture that stands still needs no new one. */
  private was = "";
  /** What stood round the labels when they were placed, and where their points were. */
  private stand: { round: string; spots: readonly ({ x: number; y: number; on: boolean } | null)[] } = { round: "", spots: [] };

  private edge(w: number, h: number): Rect {
    const f = this.free ?? { top: 0, right: 0, bottom: 0, left: 0 };
    return { left: f.left + 8, top: f.top + 6, right: w - f.right - 8, bottom: h - f.bottom - 6 };
  }

  /** The points as the labels take them: the grid's cable may begin outside of the picture, its label stands where it comes in. */
  private seenSpots(lines: () => readonly CableLine[], taken: readonly Rect[]) {
    const area = this.area;
    const sight = { left: area.left + SIGHT, top: area.top + SIGHT, right: area.right - SIGHT, bottom: area.bottom - SIGHT };
    return this.spots.map((s, i) => {
      const p = this.points[i];
      const at = s && p?.kind === "source" && p.source === "grid" ? comesIn(s, sight, lines(), taken) : null;
      return at ? { ...at, on: true } : s;
    });
  }

  /** The house turns: every label goes with its point, and one that would lie over another waits. Nothing is measured here. */
  private follow(): void {
    const taken = this.rects.list;
    const spots = this.seenSpots(() => this.cables?.() ?? [], taken);
    const { left, top, right, bottom } = this.area;
    const put: Rect[] = [];
    const meets = (a: Rect, b: Rect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    for (const [key, at] of this.beside) {
      const p = spots[this.index.get(key) ?? -1];
      const box = p && { left: p.x + at.dx, top: p.y + at.dy, right: p.x + at.dx + at.w, bottom: p.y + at.dy + at.h };
      if (!box || !p.on || box.left < left || box.right > right || box.top < top || box.bottom > bottom || [...put, ...taken].some((b) => meets(box, b))) this.hid.add(key);
      if (this.hid.has(key)) {
        this.draw(key, null);
        continue;
      }
      put.push(box!);
      this.draw(key, box!, p);
    }
    this.marks();
  }

  /** A label at its place with its line, or neither. */
  private draw(key: string, box: Rect | null, p?: { x: number; y: number }): void {
    const [tag, line] = [this.tags.get(key), this.lines.get(key)];
    if (tag && tag.el.hasAttribute("data-on") !== !!box) tag.el.toggleAttribute("data-on", !!box);
    if (box && tag) tag.el.style.transform = `translate(${box.left.toFixed(1)}px, ${box.top.toFixed(1)}px)`;
    line?.setAttribute("d", box && p ? leader(p.x, p.y, box).reduce((d, n, i) => `${d}${i === 2 ? "L" : i ? " " : ""}${n.toFixed(1)}`, "M") : "");
  }

  /** What has no words: the dots of further batteries, the places to touch, the way a feed runs, the plan's arrows. */
  private marks(): void {
    for (const [i, el] of this.dots) {
      const at = this.spots[i];
      if (at?.on) el.setAttribute("cx", at.x.toFixed(1)), el.setAttribute("cy", at.y.toFixed(1));
      el.setAttribute("display", at?.on ? "" : "none");
    }
    // the arrow of a feed points from one board to the other as they stand on the picture
    for (const p of this.points) {
      if (p.kind !== "feed") continue;
      const [a, b] = [p.from, p.to].map((k) => this.spots[this.index.get(k) ?? -1]);
      const el = a && b ? this.tags.get(p.key)?.el.querySelector<HTMLElement>(".way") : null;
      if (el) el.style.rotate = `${Math.round(Math.atan2(b!.y - a!.y, b!.x - a!.x) / EIGHTH) * 45}deg`;
    }
    if (this.plan) this.renderRoot.querySelector(".arrows")?.setAttribute("d", arrows(this.cables?.() ?? []));
    for (const [i, el] of this.ends) {
      const at = this.spots[i];
      const on = !!at?.on && !this.tags.get(this.points[i]?.key ?? "")?.el.hasAttribute("data-on");
      if (el.hidden === on) el.hidden = !on;
      if (on) el.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
    }
  }

  /**
   * Gives every label its place, once: what stands well stays, the others are looked for in small steps and then move all
   * together. `turning` and `now`: at once, as far as it is easily found (the house does not stand; somebody waits for a list).
   */
  private settle(turning = false, now = false): void {
    if (!this.hasUpdated) return;
    clearTimeout(this.rest);
    this.turning = 0;
    const w = this.clientWidth, h = this.clientHeight;
    const taken = [...this.taken()];
    const lines = this.cables?.() ?? [];
    const look = `${w},${h},${this.rects.sum}|${this.spots.map((p) => (p ? `${Math.round(p.x)},${Math.round(p.y)},${+p.on}` : "")).join(";")}`;
    if (look === this.was) return;
    // the last pixels of a turn: the labels went along and stand as well as before
    const round = `${w},${h}|${taken.map((r) => [r.left, r.top, r.right, r.bottom].map(Math.round)).join(";")}`;
    const near = this.was && this.settled && !turning && !now && !this.hid.size && round === this.stand.round && this.spots.every((p, i) => { const q = this.stand.spots[i]; return p && q ? p.on === q.on && Math.hypot(p.x - q.x, p.y - q.y) < TAIL : p === q; });
    this.was = look;
    if (near) return this.follow();
    this.stand = { round, spots: [...this.spots] };
    // what stands round the picture may come a little later
    clearTimeout(this.again);
    this.again = setTimeout(() => !this.turning && this.settle(), RECTS_MS + 50);
    const area = (this.area = this.edge(w, h));
    const spots = this.seenSpots(() => lines, taken);
    const top = this.named[0] ?? null;
    const of = (kind: FlowPoint["kind"]) => this.points.filter((p) => p.kind === kind && this.seen(p)).map((p) => p.key);
    const list = this.listed;
    // what the sheet says needs no label
    const told = new Set(list ? [...list.from, ...list.to].flatMap(({ key }) => (key?.startsWith("board:") ? [`feed:${key.slice(6)}`, `feed:${list.key.slice(6)}`] : [key])) : []);
    const order = [this._open, top, ...of("feed"), ...of("source"), ...of("board"), ...of("meter"), ...this.first, ...of("inverter"), ...of("exit"), ...this.named].filter((k, i, a): k is string => !!k && !told.has(k) && a.indexOf(k) === i);
    const sure = new Set(this.named.slice(0, this.floorId ? SURE.floor : SURE.house));
    const must = (key: string) => key === this._open || sure.has(key) || this.first.has(key) || !["user", "exit", "inverter"].includes(this.points[this.index.get(key)!]!.kind);
    const stood = this.home ?? this.beside;
    this.home = null;
    const wishes: LabelWish[] = order.flatMap((key) => {
      const at = spots[this.index.get(key) ?? -1];
      const size = this.tags.get(key);
      const near = at && at.on && at.x > area.left - 30 && at.x < area.right + 30 && at.y > area.top - 30 && at.y < area.bottom + 30;
      const old = this.settled ? stood.get(key) : undefined;
      return size && at && (near || (key === this._open && !list)) ? [{ key, x: at.x, y: at.y, w: size.w, h: size.h, must: must(key), asked: key === this._open, ...(old ? { old } : {}) }] : [];
    });
    // where cables meet, at a board, is theirs too
    this.points.forEach((p, i) => {
      const at = this.spots[i];
      if (p.kind === "board" && at?.on) taken.push({ left: at.x - JOINT, right: at.x + JOINT, top: at.y - JOINT, bottom: at.y + JOINT });
    });
    const show = ({ places: got, ahead }: Placed) => {
      this.ahead = ahead;
      const from = new Map([...this.beside].filter(([key]) => this.tags.get(key)?.el.hasAttribute("data-on")));
      this.hid.clear();
      this.beside.clear();
      for (const key of this.tags.keys()) if (!got.has(key)) this.draw(key, null);
      // (the most important first: while the house turns the others give way)
      for (const { key, x, y, w, h } of wishes) {
        const at = got.get(key);
        if (!at) continue;
        this.ways.set(key, at.way);
        this.beside.set(key, { dx: at.left - x, dy: at.top - y, w, h, cost: at.cost });
      }
      this.settled = wishes.length > 0;
      const stands = this.seenSpots(() => this.cables?.() ?? [], taken);
      this.glide(from, new Map(wishes.map((p) => [p.key, stands[this.index.get(p.key) ?? -1] ?? p])));
      this.marks();
      this.reach(got);
    };
    if (turning || now) show(placeWell(wishes, area, taken, this.ways, lines, this.ahead, true));
    if (!turning) void this.better(wishes, area, taken, lines, show);
  }

  /** Every label to its place beside its point: the ones that stand somewhere else on the picture glide there with their lines. */
  private glide(from: ReadonlyMap<string, Beside>, points: ReadonlyMap<string, { x: number; y: number }>): void {
    cancelAnimationFrame(this.gliding);
    const to = [...this.beside];
    const moves = to.some(([key, at]) => Math.hypot(at.dx - (from.get(key)?.dx ?? at.dx), at.dy - (from.get(key)?.dy ?? at.dy)) > 1) && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    let start = 0;
    const step = (now: number) => {
      start ||= now;
      const t = moves ? Math.min(1, (now - start) / GLIDE_MS) : 1;
      const left = (1 - t) ** 3;
      for (const [key, at] of to) {
        const [had, p] = [from.get(key) ?? at, points.get(key)!];
        const [dx, dy] = [at.dx + (had.dx - at.dx) * left, at.dy + (had.dy - at.dy) * left];
        // (a house that turns before they are there takes them along as they stand)
        this.beside.set(key, { ...at, dx, dy });
        this.draw(key, { left: p.x + dx, top: p.y + dy, right: p.x + dx + at.w, bottom: p.y + dy + at.h }, p);
      }
      if (t < 1) this.gliding = requestAnimationFrame(step);
    };
    step(performance.now());
  }

  /** Looks for the best places in steps that leave a slow device time for everything else. */
  private async better(wishes: LabelWish[], area: Rect, taken: readonly Rect[], lines: readonly CableLine[], show: (p: Placed) => void): Promise<void> {
    const mine = ++this.search;
    const pause = () => new Promise<void>((ok) => setTimeout(ok));
    const find = async (): Promise<Placed | null> => {
      const steps = placing(wishes, area, taken, this.ways, lines, this.ahead);
      for (let since = performance.now(); ; ) {
        const at = steps.next();
        if (at.done) return at.value;
        if (performance.now() - since < STEP_MS) continue;
        await pause();
        if (mine !== this.search) return null;
        since = performance.now();
      }
    };
    await pause();
    if (mine !== this.search || !this.isConnected) return;
    let got = await find();
    // a small user never speaks where a bigger one has no word
    const names = this.named.filter((k) => wishes.some((w) => w.key === k));
    for (let late = got && passedOver(names, got.places); got && late && !this.first.has(late); late = got && passedOver(names, got.places)) {
      this.first.add(late);
      wishes.find((w) => w.key === late)!.must = true;
      got = await find();
    }
    if (got && mine === this.search) show(got);
  }

  /** A place to touch is as large as a finger wherever nothing else is that near. */
  private reach(got: ReadonlyMap<string, { left: number; top: number }>): void {
    const boxes = [...got].flatMap(([key, at]) => {
      const size = this.tags.get(key);
      return size ? [{ left: at.left, top: at.top, right: at.left + size.w, bottom: at.top + size.h }] : [];
    });
    const shown = [...this.ends].filter(([, el]) => !el.hidden).map(([i, el]) => ({ el, at: this.spots[i]! }));
    for (const { el, at } of shown) {
      const alone = shown.every((o) => o.el === el || Math.max(Math.abs(o.at.x - at.x), Math.abs(o.at.y - at.y)) >= TOUCH) && !boxes.some((b) => at.x + TOUCH / 2 > b.left && at.x - TOUCH / 2 < b.right && at.y + TOUCH / 2 > b.top && at.y - TOUCH / 2 < b.bottom);
      el.toggleAttribute("data-alone", alone);
    }
  }

  /** A board carries its name on an open floor, and wherever a home has several. */
  private boardSeen(p: Board): boolean {
    return !!this.floorId || p.many;
  }

  /** Whether a point has a label (users: only the ones that are named). */
  private seen(p: FlowPoint): boolean {
    return p.key === this._open || (p.kind === "user" ? this.named.includes(p.key) : p.kind === "inverter" ? !!this.floorId : p.kind === "board" ? this.boardSeen(p) : true);
  }

  private tap(e: Event, key: string): void {
    e.stopPropagation();
    const from = e.currentTarget as HTMLElement;
    this.opener = from.dataset.from ?? null;
    this._open = this._open === key ? null : key;
  }

  /** A label that is there opens what it speaks of: the device, or "Power now" for a source. A board has its list. */
  private ask(e: Event, p: FlowPoint): void {
    if (p.kind === "board" || p.kind === "inverter") return this.tap(e, p.key);
    e.stopPropagation();
    this._open = null;
    this.dispatchEvent(p.kind === "user" ? new CustomEvent("flow-user", { detail: { id: p.id, floorId: p.floorId, roomId: p.roomId } }) : new CustomEvent("flow-power"));
  }

  protected render() {
    const hass = this.hass;
    if (!hass) return nothing;
    const t = (k: I18nKey) => translate(hass, k);
    const shown = this.points.filter((p): p is Exclude<FlowPoint, { kind: "dot" }> => p.kind !== "dot" && this.seen(p));
    const list = this.listed;
    const today = (p: FlowPoint) => {
      const kwh = p.kind === "user" ? this.kwh?.get(p.id) : undefined;
      return kwh === undefined ? "" : `${t("wire_today")} ${formatNumber(hass, kwh, kwh < 10 ? 2 : 1)} kWh`;
    };
    return html`<svg class="lines" aria-hidden="true">${shown.map((p) => svg`<path data-line=${p.key} class=${p.kind} style=${p.kind === "source" ? `--tone:${tone(p.source)}` : ""} marker-start=${p.kind === "meter" ? "none" : `url(#dot-${p.kind === "source" ? p.source : "user"})`} />`)}
        ${this.points.map((p, i) => (p.kind === "dot" ? svg`<circle class="dot" data-dot=${i} r="3.4" fill=${tone(p.source)} display="none" />` : nothing))}
        <path class="arrows" d="" />
        <defs>${(["user", "solar", "battery", "grid"] as const).map((k) => svg`<marker id=${`dot-${k}`} markerWidth="9" markerHeight="9" refX="4.5" refY="4.5" markerUnits="userSpaceOnUse"><circle cx="4.5" cy="4.5" r="3.4" fill=${k === "user" ? "#fff" : tone(k)} stroke="#070d1a" stroke-width="1.6" /></marker>`)}</defs>
      </svg>
      ${this.points.map((p, i) => (p.kind === "user" || p.kind === "board" || p.kind === "inverter" ? html`<button type="button" class="end" data-end=${i} data-from=${`end:${p.key}`} hidden aria-label=${`${p.name}: ${through(hass, p)}`} @click=${(e: Event) => this.tap(e, p.key)}></button>` : nothing))}
      ${shown.map((p) => {
        const open = p.key === this._open;
        const watts = through(hass, p);
        if (p.kind === "source") return html`<button type="button" class="tag source ${p.takes ? "takes" : ""}" data-tag=${p.key} style=${`--tone:${tone(p.source)}`} aria-haspopup="dialog" aria-label=${`${p.name}: ${watts}`} @click=${(e: Event) => this.ask(e, p)}>${icon(p.source, 15)}<b>${watts}</b></button>`;
        if (p.kind === "meter") return html`<button type="button" class="tag source" data-tag=${p.key} style=${`--tone:${tone(p.meter)}`} aria-haspopup="dialog" aria-label=${`${p.name}: ${p.text}`} @click=${(e: Event) => this.ask(e, p)}>${icon(p.meter, 15)}<b>${p.text}</b></button>`;
        if (p.kind === "exit") return html`<span class="tag exit" data-tag=${p.key}><span class="n">${p.name}</span><b>${watts}</b></span>`;
        if (p.kind === "feed") {
          // on a phone the boards beside it have their names: an arrow the way it goes is enough
          const short = !this.wide && [p.from, p.to].every((k) => shown.some((x) => x.key === k));
          return html`<button type="button" class="tag feed" data-tag=${p.key} data-from=${`tag:${p.key}`} aria-label=${`${p.name}: ${watts}`} @click=${(e: Event) => this.tap(e, `board:${p.key.slice(5)}`)}>${short ? ARROW : html`<span class="n">${p.name}</span>`}<b>${watts}</b></button>`;
        }
        const more = open ? today(p) : "";
        // on a phone a board says its name, the feed says the watts
        const bare = p.kind === "board" && !this.wide && !this.floorId;
        return html`<button type="button" class="tag ${p.kind} ${open ? "open" : ""} ${p.key === this.named[0] ? "top" : ""}" data-tag=${p.key} data-from=${`tag:${p.key}`} aria-expanded=${p.kind === "user" ? nothing : open} aria-haspopup=${p.kind === "user" ? "dialog" : nothing} aria-label=${[`${p.name}: ${watts}`, today(p)].filter(Boolean).join(", ")} @click=${(e: Event) => this.ask(e, p)}>
          <span class="n">${p.name}</span>${bare ? nothing : html`<b>${watts}</b>`}${more ? html`<small>${more}</small>` : nothing}
          ${open && p.kind === "board" && !list
            ? html`<span class="list">${boardParts(p).map(([k, rows]) => html`<small>${t(k)}</small>${rows.map((c) => html`<span class=${c.watts && !c.why ? "" : "why"}>${c.name}</span><b>${figure(hass, c)}</b>`)}`)}</span>`
            : nothing}
        </button>`;
      })}
      ${list ? html`<h3d-flow-board .hass=${hass} .board=${list} .over=${this.over} @sheet-close=${() => (this._open = null)}></h3d-flow-board>` : nothing}`;
  }

  static styles = css`
    :host {
      position: absolute;
      inset: 0;
      z-index: 3;
      pointer-events: none;
      font: 500 min(0.8125rem, 20px) / 1.2 var(--fp3d-font);
      color: var(--fp3d-text);
      animation: come 0.5s ease-out;
    }
    @keyframes come {
      from {
        opacity: 0;
      }
    }
    .lines {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      overflow: visible;
    }
    /* a board's sheet lies over what else stands on the picture */
    :host([sheet]) {
      z-index: 40;
    }
    /* thin and grey: a line to a label is no cable */
    .lines > path {
      stroke: color-mix(in srgb, var(--fp3d-text) 82%, var(--fp3d-chrome-solid));
      stroke-width: 1.2;
      fill: none;
      filter: drop-shadow(0 0 1px var(--fp3d-chrome-solid));
    }
    /* a meter hangs on no cable */
    .lines > .meter {
      stroke-dasharray: 2 4;
    }
    .lines > .arrows {
      fill: #fff;
      stroke: #070d1a;
      stroke-width: 0.8;
      filter: none;
    }
    button {
      font: inherit;
      color: inherit;
      border: 0;
      cursor: pointer;
    }
    .tag {
      position: absolute;
      left: 0;
      top: 0;
      box-sizing: border-box;
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 0 7px;
      width: max-content;
      min-height: 26px;
      padding: 5px 10px;
      border-radius: 13px;
      background: var(--fp3d-chrome-solid);
      /* the light edge lifts it off a dark house */
      box-shadow: var(--edge), 0 1px 5px rgb(0 0 0 / 0.35);
      --edge: 0 0 0 1px color-mix(in srgb, var(--fp3d-text) 30%, transparent);
      text-align: start;
      visibility: hidden;
      opacity: 0;
      transition: opacity 0.25s ease-out;
    }
    .tag[data-on] {
      visibility: visible;
      opacity: 1;
      pointer-events: auto;
    }
    .tag:focus-visible,
    .end:focus-visible {
      outline: 2px solid var(--fp3d-accent);
      outline-offset: 2px;
    }
    .n {
      flex: 0 1 auto;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      /* (as wide as its letters are large) */
      max-width: min(9em, 50vw);
    }
    .open {
      max-width: min(17em, 88vw);
    }
    .open .n {
      max-width: 14em;
      white-space: normal;
    }
    .feed {
      flex-wrap: nowrap;
    }
    .feed .n {
      max-width: 260px;
    }
    .way {
      flex: none;
      align-self: center;
    }
    .dot {
      stroke: #070d1a;
      stroke-width: 1.6;
    }
    .exit {
      border-radius: 8px;
    }
    .exit .n {
      max-width: 190px;
    }
    b {
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    small {
      flex-basis: 100%;
      font-size: min(0.75rem, 18px);
      color: var(--fp3d-muted);
    }
    .source {
      flex-wrap: nowrap;
      align-items: center;
      gap: 5px;
      padding-inline: 8px 10px;
      background: var(--tone);
      color: #0b1020;
    }
    /* who uses most, seen at once */
    .top:not(.open) {
      background: var(--fp3d-text);
      color: var(--fp3d-chrome-solid);
    }
    .top:not(.open) b {
      font-size: 1.15em;
    }
    /* full: it gives; a ring: it takes */
    .source.takes {
      background: var(--fp3d-chrome-solid);
      color: var(--fp3d-text);
      box-shadow: inset 0 0 0 2px var(--tone), 0 1px 5px rgb(0 0 0 / 0.35);
    }
    .open {
      z-index: 2;
    }
    .list {
      flex-basis: 100%;
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 3px 12px;
      margin-top: 5px;
      padding-top: 5px;
      border-top: 1px solid var(--fp3d-line);
    }
    .list > small:not(:first-child) {
      margin-top: 4px;
    }
    .list > small {
      grid-column: 1 / -1;
    }
    .list > span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    /* why nothing is known is read to its end */
    .list > .why {
      white-space: normal;
    }
    .end {
      position: absolute;
      left: -14px;
      top: -14px;
      width: 28px;
      height: 28px;
      padding: 0;
      border-radius: 50%;
      background: none;
      pointer-events: auto;
    }
    .end[data-alone] {
      left: -22px;
      top: -22px;
      width: 44px;
      height: 44px;
    }
    .end[hidden] {
      display: none;
    }
    @media (prefers-reduced-motion: reduce) {
      :host {
        animation: none;
      }
      .tag {
        transition: none;
      }
    }
  `;
}

defineElement("h3d-flow-board", Fp3dFlowBoard);
defineElement("h3d-flow-key", Fp3dFlowKey);
defineElement("h3d-flow-layer", Fp3dFlowLayer);
