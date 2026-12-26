// Where a device's sheet stands (#809), for the sheet itself (components/device-sheet.ts) and a TV's
// (components/tv-view.ts): on a phone it comes up from the bottom, on top of the tab bar, and is pulled down to close;
// on a wide window it is a panel at the side, over the room's panel when one is open. The house behind stays free: a
// lamp shows its new light while the finger is still on the bar. The host renders `.box` with `frameHead()` as its
// first part and has `frameCss` among its styles.

import { css, html, type LitElement, type ReactiveController, type TemplateResult } from "lit";
import { PULL_BAR, SheetPull } from "./sheet-pull.ts";
import { undoClear } from "./undo-bar.ts";
import { unsafeCSS } from "lit";
import { quietTaps, tapOutside } from "./tap-outside.ts";

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface Place {
  /** A panel at the side, not a sheet from the bottom. */
  side: boolean;
  /** Kept free under it, px. */
  bottom: number;
  left: number;
  right: number;
  /** The side panel fills the height from here (the room's panel lies behind it); null: as high as it needs. */
  top: number | null;
  width: number;
}

/** The card on the stage that a sheet grows out of and goes back into (#833). */
export interface GrowFrom {
  /** Where it was when the sheet opened. */
  start: DOMRect | null;
  /** Where it is now. */
  now: () => DOMRect | null;
}

const GROW_MS = 260;
const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const CARD_ROUND = 20;

/** The part of a sheet at `to` that lies over the card at `from`, and the way there: the sheet opens out of it. */
export function growth(from: { left: number; top: number; width: number; height: number }, to: { left: number; top: number; width: number; height: number }): { translate: string; clipPath: string } {
  // middle on middle; what is larger than the card is cut away
  const x = from.left + from.width / 2 - to.left - to.width / 2;
  const y = from.top + from.height / 2 - to.top - to.height / 2;
  const [h, v] = [Math.max(0, (to.width - from.width) / 2), Math.max(0, (to.height - from.height) / 2)];
  return { translate: `${Math.round(x)}px ${Math.round(y)}px`, clipPath: `inset(${Math.round(v)}px ${Math.round(h)}px round ${CARD_ROUND}px)` };
}

const SIDE_WIDTH = 400;
const GAP = 14;

/**
 * Where the sheet goes in a window of `w` x `h`: `bars` are what stands over the picture (the tab bar, the plates at the
 * foot), `room` the open room's panel, `view` the picture itself (Home Assistant's sidebar is beside it).
 */
export function sheetPlace(w: number, h: number, upright: boolean, bars: readonly Box[], room: Box | null, view: Box | null): Place {
  const wide = view && view.right - view.left > w * 0.6 ? view : { left: 0, right: w, top: 0, bottom: h };
  const foot = (left: number, right: number) => {
    let edge = Math.min(h, wide.bottom > h * 0.6 ? wide.bottom : h);
    const floor = edge;
    for (const b of bars) if (b.bottom > b.top && b.left < right && b.right > left && b.bottom > floor - 24 && b.top > h * 0.5) edge = Math.min(edge, b.top);
    return h - edge;
  };
  if (upright) return { side: false, bottom: foot(wide.left + (wide.right - wide.left) * 0.3, wide.right - (wide.right - wide.left) * 0.3), left: wide.left, right: w - wide.right, top: null, width: 0 };
  if (room && room.bottom - room.top > 120) return { side: true, bottom: h - room.bottom, left: 0, right: w - room.right, top: room.top, width: Math.max(360, room.right - room.left) };
  const right = w - wide.right + GAP;
  return { side: true, bottom: foot(w - right - SIDE_WIDTH, w - right) + GAP, left: 0, right, top: null, width: SIDE_WIDTH };
}

/** The room's panel is a sheet from the bottom on the same windows (panel.ts). */
const UPRIGHT = "(max-width: 700px), (orientation: portrait) and (max-width: 1000px)";

type Host = LitElement & { over?: (() => Iterable<Element | null | undefined>) | null; from?: GrowFrom | null };

const still = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Closes; a quick second tap at the same place presses nothing of what comes up there (#836). */
export const quietly = (close: () => void): void => {
  quietTaps();
  close();
};

export class SheetFrame implements ReactiveController {
  private readonly host: Host;
  private readonly pull: SheetPull;
  private readonly close: () => void;
  private outside: (() => void) | null = null;
  private grown = false;
  /** Where the box was last: once it is closed it goes back into the card from there. */
  private seen: DOMRect | null = null;
  private release: (() => void) | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private last = "";
  private told = "";
  /** The element that draws the sheet: it hears `sheet-place`, also when the sheet has gone. */
  private parent: Element | null = null;

  constructor(host: Host, close: () => void) {
    this.host = host;
    this.close = close;
    this.pull = new SheetPull({ close: () => quietly(close), on: () => !host.hasAttribute("side") });
    host.addController(this);
  }

  hostConnected(): void {
    if (typeof addEventListener !== "function") return;
    this.release = undoClear(() => this.box());
    // a tap beside it closes it and nothing else (#836)
    this.outside = tapOutside(() => this.box(), this.close);
    this.grown = false;
    const root = this.host.getRootNode?.();
    this.parent = typeof ShadowRoot === "function" && root instanceof ShadowRoot ? root.host : null;
    addEventListener("resize", this.place);
    // the bar under it changes its height with the texts in it, a room's panel opens or closes
    this.timer = setInterval(this.place, 400);
  }

  hostDisconnected(): void {
    this.release?.();
    this.release = null;
    this.outside?.();
    this.outside = null;
    this.shrink();
    removeEventListener("resize", this.place);
    clearInterval(this.timer);
    this.pull.attach(null);
    if (this.told) this.say({ bottom: 0, right: 0 });
    this.told = "";
  }

  hostUpdated(): void {
    this.pull.attach(this.box());
    this.place();
    this.grow();
  }

  /** Out of the card that was tapped; with less motion it only fades in. */
  private grow(): void {
    const box = this.box();
    if (this.grown || !box?.offsetHeight) return;
    this.grown = true;
    const from = this.host.from?.start;
    if (!from || !box.animate) return;
    this.host.toggleAttribute("grown", true);
    if (still()) return void box.animate({ opacity: [0, 1] }, 160);
    const start = growth(from, box.getBoundingClientRect());
    box.animate([{ ...start, opacity: 0.6 }, { opacity: 1, offset: 0.35 }, { translate: "0 0", clipPath: "inset(0 0 round 28px)", opacity: 1 }], { duration: GROW_MS, easing: EASE });
  }

  /** Back into the card: a plain plate in its place, as the sheet itself has gone. */
  private shrink(): void {
    const [from, box] = [this.seen, this.host.from];
    this.seen = null;
    if (!from || !box || still()) return;
    requestAnimationFrame(() => {
      const to = box.now();
      const root = this.parent?.shadowRoot;
      if (!to || !root) return;
      const plate = document.createElement("div");
      plate.setAttribute("aria-hidden", "true");
      plate.style.cssText = `position:fixed;z-index:39;pointer-events:none;box-sizing:border-box;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;background:var(--fp3d-chrome-solid);border-radius:28px`;
      root.append(plate);
      const gone = () => plate.remove();
      plate.animate([{ clipPath: "inset(0 0 round 28px)", opacity: 1 }, { opacity: 1, offset: 0.6 }, { ...growth(to, from), opacity: 0 }], { duration: GROW_MS - 40, easing: EASE, fill: "forwards" }).finished.then(gone, gone);
    });
  }

  private box(): HTMLElement | null {
    return this.host.renderRoot?.querySelector?.<HTMLElement>(".box") ?? null;
  }

  private readonly place = (): void => {
    if (typeof matchMedia !== "function" || typeof innerWidth !== "number" || !this.host.isConnected) return;
    const over = [...(this.host.over?.() ?? [])].filter((e): e is Element => !!e);
    const rect = (e: Element) => e.getBoundingClientRect();
    const isRoom = (e: Element) => e.localName === "fp3d-room-panel";
    const room = over.find(isRoom);
    const root = this.host.getRootNode();
    const upright = matchMedia(UPRIGHT).matches;
    // on a phone the sheet covers the tiles and stands on the tab bar
    const bars = over.filter((e) => !isRoom(e) && !(upright && e.classList.contains("thumb")));
    const p = sheetPlace(innerWidth, innerHeight, upright, bars.map(rect), room ? rect(room) : null, root instanceof ShadowRoot ? rect(root.host) : null);
    this.set(p);
    this.tell(p);
  };

  /** What of the window the sheet covers now, for the picture behind it (`sheet-place`: px from the lower and from the right edge, 0 once it is closed). */
  private tell(p: Place): void {
    const box = this.box();
    if (!box?.offsetHeight) return;
    if (this.host.from) this.seen = box.getBoundingClientRect();
    const detail = p.side ? { bottom: 0, right: Math.round(p.right + box.offsetWidth) } : { bottom: Math.round(p.bottom + box.offsetHeight), right: 0 };
    const now = JSON.stringify(detail);
    if (now === this.told) return;
    this.told = now;
    this.say(detail);
  }

  private say(detail: { bottom: number; right: number }): void {
    this.parent?.dispatchEvent(new CustomEvent("sheet-place", { detail, bubbles: true, composed: true }));
  }

  private set(p: Place): void {
    const now = JSON.stringify(p);
    if (now === this.last) return;
    this.last = now;
    const s = this.host.style;
    this.host.toggleAttribute("side", p.side);
    this.host.toggleAttribute("tall", p.top !== null);
    for (const k of ["bottom", "left", "right", "top", "width"] as const) s.setProperty(`--sf-${k}`, `${Math.round(p[k] ?? 0)}px`);
  }
}

/** The grab bar and the head: an icon, the name, one line under it, X. All of it pulls the sheet down. */
export function frameHead(o: { icon: unknown; on: boolean; name: string; line: unknown; close: string; onClose: () => void; extra?: unknown }): TemplateResult {
  return html`<div class="grab" data-pull aria-hidden="true"></div>
    <header data-pull>
      <span class="sym ${o.on ? "lit" : ""}" aria-hidden="true">${o.icon}</span>
      <div class="who">
        <h2>${o.name}</h2>
        <p>${o.line}</p>
      </div>
      ${o.extra ?? ""}
      <button class="x" title=${o.close} aria-label=${o.close} @click=${() => quietly(o.onClose)}>
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </header>`;
}

export const frameCss = css`
  :host {
    position: fixed;
    inset: 0;
    z-index: 40;
    display: block;
    pointer-events: none;
    font-size: 1rem;
    --sheet-key: color-mix(in srgb, var(--fp3d-text) 14%, var(--fp3d-chrome-solid));
    --sheet-press: color-mix(in srgb, var(--fp3d-text) 26%, var(--fp3d-chrome-solid));
  }
  .box {
    position: absolute;
    left: var(--sf-left, 0px);
    right: var(--sf-right, 0px);
    bottom: var(--sf-bottom, 0px);
    max-height: calc(100% - var(--sf-bottom, 0px) - 20px);
    display: flex;
    flex-direction: column;
    gap: 14px;
    box-sizing: border-box;
    padding: 0 16px max(8px, env(safe-area-inset-bottom));
    border-radius: 28px 28px 0 0;
    background: var(--fp3d-chrome-solid);
    color: var(--fp3d-text);
    box-shadow: 0 -1px 0 var(--fp3d-line), 0 -12px 40px rgba(0, 0, 0, 0.28);
    outline: none;
    pointer-events: auto;
    animation: sheet-up 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  :host([grown]) .box {
    animation: none;
  }
  :host([side]) .box {
    left: auto;
    width: var(--sf-width, 400px);
    max-width: calc(100% - 28px);
    max-height: calc(100% - var(--sf-bottom, 0px) - 14px);
    padding: 0 20px 10px;
    border-radius: 28px;
    box-shadow: 0 0 0 1px var(--fp3d-line), var(--fp3d-shadow);
  }
  :host([side]:not([grown])) .box {
    animation-name: sheet-in;
  }
  :host([side][tall]) .box {
    top: var(--sf-top);
    max-height: none;
  }
  @keyframes sheet-up {
    from {
      translate: 0 40%;
      opacity: 0;
    }
  }
  @keyframes sheet-in {
    from {
      translate: 24px 0;
      opacity: 0;
    }
  }
  .grab {
    display: grid;
    place-items: center;
    flex: none;
    height: 18px;
    margin-bottom: -8px;
    cursor: grab;
    touch-action: none;
  }
  .grab::before {
    content: "";
    ${unsafeCSS(PULL_BAR)}
  }
  :host([side]) .grab {
    visibility: hidden;
  }
  header {
    flex: none;
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 60px;
    touch-action: none;
  }
  .sym {
    flex: none;
    display: grid;
    width: 30px;
    color: var(--fp3d-muted);
  }
  .lit {
    color: var(--fp3d-accent);
  }
  .who {
    flex: 1;
    min-width: 0;
  }
  h2 {
    margin: 0;
    font: 700 1.5rem/1.15 var(--fp3d-title-font);
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
  .who p {
    margin: 2px 0 0;
    color: var(--fp3d-muted);
    font-size: 0.9375rem;
    line-height: 1.3;
  }
  button {
    font: inherit;
    color: inherit;
    border: 0;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    -webkit-user-select: none;
    user-select: none;
  }
  .x {
    flex: none;
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    padding: 0;
    border-radius: 50%;
    background: var(--sheet-key);
  }
  button:focus-visible {
    outline: 3px solid var(--fp3d-text);
    outline-offset: 2px;
  }
  .x:active {
    background: var(--sheet-press);
  }
  @media (prefers-reduced-motion: reduce) {
    .box {
      animation: none !important;
    }
  }
`;
