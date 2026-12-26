// The card of a TV or a speaker (#830, #833): what it is, what it does now and one main button. It hangs there by itself
// while something plays, and a tap on the TV or the speaker brings it in any state. A tap on the card opens the large
// controls (tv-view.ts, device-sheet.ts), which have the rest: volume, sources, next and previous.
// A part of the lazy chunk view-cards.ts.

import { css, html, nothing, svg } from "lit";
import { pictureGone, pictureHere } from "../broken-picture.ts";
import { callServiceSafe } from "../failure.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { ACT_KEYS, commanded, mainAct, playService, target, tvAct, type MediaAct } from "../media-play.ts";
import { PRESS_MS, TURNING, type TvInfo } from "../tv-remote.ts";
import type { HomeAssistant } from "../types.ts";
import { isBlack, tvArt, whole, wholeHere } from "../whole-picture.ts";

/** What a player's card shows (view3d.ts gives it). */
export interface MediaNow {
  id: string;
  /** Every player it stands for: both speakers of a pair. */
  ids: string[];
  /** The title, the app or the input. */
  title: string;
  state: string;
  picture: string | null;
  tv?: boolean;
  /** One key for the TV, whichever of its players has the card (#775). */
  key?: string;
  /** A tap brought it. */
  asked?: boolean;
  /** Nothing plays: no card by itself, only its line in the list of the cards. */
  rests?: boolean;
}

export interface MediaCardOptions {
  hass: HomeAssistant;
  now: MediaNow;
  /** What all players of a TV say together: the same as in its large controls. */
  tv: TvInfo | null;
  name: string;
  index: number;
  /** Only looking: no button that switches. */
  locked: boolean;
  /** Weak graphics: no glass. */
  plain: boolean;
  /** ✕; null: it has none (the past). */
  close: (() => void) | null;
  /** On or off for a TV, by its own rules (tv-view.ts pressPower). */
  power: () => void;
  again: () => void;
}

const STATES: ReadonlySet<string> = new Set(["playing", "paused", "idle", "on", "off", "buffering"]);
const stateKey = (state: string): I18nKey => (state === "standby" ? "state_off" : state === "buffering" ? "state_playing" : STATES.has(state) ? (`state_${state}` as I18nKey) : "state_unavailable");

const icon = (d: unknown) => svg`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TV = svg`<rect x="3" y="5" width="18" height="12" rx="1.6"/><path d="M8 20.5h8"/>`;
const SPEAKER = svg`<rect x="6.5" y="3" width="11" height="18" rx="2.4"/><circle cx="12" cy="14.5" r="3.2"/><circle cx="12" cy="7" r="1"/>`;
const POWER = svg`<path d="M12 3.5v8M7 6.5a8 8 0 1 0 10 0"/>`;
const ACTS: Record<MediaAct, unknown> = { on: POWER, off: POWER, play: svg`<path d="M8 5v14l11-7z" fill="currentColor"/>`, pause: svg`<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="3"/>` };
const CLOSE = svg`<path d="M7 7l10 10M17 7 7 17"/>`;

/** The pictures that did not come: no large place is kept for them. */
const broken = new Set<string>();

/** The button as last pressed, until the player says so (a cloud speaker answers late, #400). */
const pressed = new Map<string, { act: MediaAct; was: string; at: number }>();
const ANSWER_MS = 8000;
const waits = (act: MediaAct): number => (act === "on" || act === "off" ? PRESS_MS : ANSWER_MS);

/**
 * What the state is after the last press: a second tap while it still says "playing" must not send pause again.
 */
export function heard(id: string, state: string, now = Date.now()): string {
  const p = pressed.get(id);
  if (!p) return state;
  if (p.was !== state || now - p.at > waits(p.act)) return pressed.delete(id), state;
  return p.act === "play" ? "playing" : p.act === "pause" ? "paused" : state;
}

/** Whether a speaker was switched and has not answered yet; a TV's own is TvInfo.turning. */
function turning(id: string): "on" | "off" | null {
  const act = pressed.get(id)?.act;
  return act === "on" || act === "off" ? act : null;
}

export function pressMain(o: Pick<MediaCardOptions, "hass" | "now" | "tv" | "power" | "again">, act: MediaAct): void {
  const { hass, now, tv } = o;
  if (now.tv && (act === "on" || act === "off")) return o.power();
  const ids = act === "on" || act === "off" ? now.ids : commanded(hass, now.ids);
  const service = act === "on" ? "turn_on" : act === "off" ? "turn_off" : playService(hass.states[now.id], act === "play");
  const was = tv?.state ?? hass.states[now.id]?.state ?? "";
  pressed.set(now.id, { act, was, at: Date.now() });
  o.again();
  // a player that never answers shows what it says itself again
  setTimeout(o.again, waits(act) + 50);
  const failed = (error: string) => (pressed.delete(now.id), o.again(), translate(hass, "service_failed", { error }));
  const own = tv?.calls.play_pause;
  if (!own) return callServiceSafe(hass, "media_player", service, { entity_id: target(ids) }, failed);
  // of a TV's players the one that plays gets it
  const known = own.service === "media_play" || own.service === "media_pause";
  callServiceSafe(hass, own.domain, known ? (act === "play" ? "media_play" : "media_pause") : own.service, own.data, failed);
}

export function mediaCard(o: MediaCardOptions) {
  const { hass, now, name, tv } = o;
  const t = (k: I18nKey) => translate(hass, k);
  const st = hass.states[now.id];
  const state = heard(now.id, tv?.state ?? now.state);
  const way = tv ? tv.turning : turning(now.id);
  const act = o.locked ? null : (way ?? (tv ? tvAct(tv, state) : mainAct(st && { ...st, state }, now.tv)));
  const word = t(way ? TURNING[way] : stateKey(state));
  // a TV that shows something needs no word for it
  const line = way ? word : tv?.on && tv.home ? t("tv_key_home") : now.title && !/^(off|standby|unavailable)$/.test(state) ? (state === "playing" || state === "on" ? now.title : `${word} · ${now.title}`) : word;
  const picture = tv && now.picture ? tvArt(tv) : now.picture;
  // the card that a tap on a TV brought has the picture large (#843)
  const large = !!tv?.on && !!now.asked && !!picture && !broken.has(picture);
  const live = state === "playing" || state === "buffering";
  const button = act ? (way ? word : t(ACT_KEYS[act])) : "";
  // the button acts once, by the lifted finger or by the click: while something plays the view draws all the time, and
  // some tablets then drop the click (#400)
  const once = (e: Event) => {
    const el = e.currentTarget as HTMLElement;
    if (Date.now() - Number(el.dataset.acted ?? 0) < 700) return;
    el.dataset.acted = String(Date.now());
    // on its way: a second press would undo the first
    if (act && !way) pressMain(o, act);
  };
  return html`<svg class="fp3d-holo-link" data-holo=${o.index} hidden aria-hidden="true"><line x1="0" y1="0" x2="0" y2="0" /><circle cx="0" cy="0" r="3" /></svg>
    <div class="fp3d-holo fp3d-mc ${now.asked ? "fp3d-mc-asked" : ""} ${o.plain ? "fp3d-holo-plain" : ""}" data-holo=${o.index} hidden role="group" aria-label=${name}>
      ${large ? whole({ src: picture, cls: "fp3d-mc-screen", done: (ok) => (ok || broken.add(picture), o.again()) }) : nothing}
      <span class="fp3d-mc-art ${live ? "fp3d-mc-live" : ""}" aria-hidden="true">${icon(now.tv ? TV : SPEAKER)}${picture && !large ? html`<img src=${picture} alt="" @error=${pictureGone} @load=${tv ? (e: Event) => (wholeHere(e), isBlack(picture) && o.again()) : pictureHere} />` : nothing}</span>
      <button class="fp3d-holo-htext fp3d-mc-text" aria-haspopup="dialog"><b title=${name}>${name}</b><span>${line}</span></button>
      ${act
        ? html`<button
            class="fp3d-mc-main ${!way && (act === "on" || act === "play") ? "fp3d-mc-strong" : ""}"
            aria-label=${button}
            title=${button}
            aria-busy=${!!way}
            aria-disabled=${way ? "true" : nothing}
            @pointerdown=${(e: PointerEvent) => ((e.currentTarget as HTMLElement).dataset.pressed = String(e.pointerId))}
            @pointerup=${(e: PointerEvent) => {
              const el = e.currentTarget as HTMLElement;
              if (el.dataset.pressed !== String(e.pointerId)) return;
              delete el.dataset.pressed;
              once(e);
            }}
            @click=${once}
          >
            ${icon(ACTS[act])}<span>${button}</span>
          </button>`
        : nothing}
      ${o.close ? html`<button class="fp3d-holo-close fp3d-mc-x" title=${t("close")} aria-label=${`${name}: ${t("close")}`} @click=${(e: Event) => (e.stopPropagation(), o.close!())}>${icon(CLOSE)}</button>` : nothing}
    </div>`;
}

export const mediaCss = css`
  .fp3d-holo.fp3d-mc {
    display: grid;
    grid-template-columns: 44px minmax(0, max-content) auto 44px;
    align-items: center;
    column-gap: 10px;
    width: max-content;
    max-width: min(20rem, calc(100vw - 16px));
    box-sizing: border-box;
    padding: 8px 4px 8px 10px;
    border-radius: 20px;
    overflow: visible;
    background: color-mix(in srgb, var(--fp3d-chrome-solid) 94%, transparent);
    border: 1px solid var(--fp3d-line);
    box-shadow: var(--fp3d-shadow);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    color: var(--fp3d-text);
    text-shadow: none;
  }
  .fp3d-holo.fp3d-mc[hidden] {
    display: none;
  }
  .fp3d-mc-art {
    position: relative;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 12px;
    overflow: hidden;
    background: color-mix(in srgb, var(--fp3d-text) 10%, transparent);
    color: var(--fp3d-muted);
  }
  .fp3d-mc-live {
    color: var(--fp3d-accent);
  }
  .fp3d-mc svg {
    width: 24px;
    height: 24px;
  }
  .fp3d-mc-art img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .fp3d-holo .fp3d-mc-text {
    display: grid;
    gap: 1px;
    align-self: stretch;
    align-content: center;
    min-width: 72px;
    max-width: 9.4rem;
    margin: 0;
    padding: 0;
    cursor: pointer;
  }
  .fp3d-holo .fp3d-mc-text > * {
    display: block;
    margin: 0;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .fp3d-mc-text b {
    font-size: 0.9375rem;
  }
  .fp3d-mc-text span {
    color: var(--fp3d-muted);
    font-size: 0.875rem;
  }
  .fp3d-holo .fp3d-mc-main {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-width: 48px;
    height: 48px;
    padding: 0;
    border: 0;
    border-radius: 24px;
    background: color-mix(in srgb, var(--fp3d-text) 14%, var(--fp3d-chrome-solid));
    color: var(--fp3d-text);
    font: inherit;
    font-size: 1rem;
    font-weight: 600;
    cursor: pointer;
    pointer-events: auto;
    touch-action: manipulation;
  }
  .fp3d-holo .fp3d-mc-strong {
    background: var(--fp3d-accent);
    color: var(--fp3d-accent-text);
  }
  .fp3d-mc-main[aria-busy="true"] {
    cursor: default;
    animation: mc-wait 1.2s ease-in-out infinite alternate;
  }
  @keyframes mc-wait {
    to {
      opacity: 0.45;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .fp3d-mc-main[aria-busy="true"] {
      animation: none;
      opacity: 0.6;
    }
  }
  .fp3d-mc-main > span {
    display: none;
  }
  .fp3d-holo .fp3d-mc-x {
    position: static;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--fp3d-muted);
    cursor: pointer;
  }
  .fp3d-holo .fp3d-mc-x::before {
    display: none;
  }
  .fp3d-holo .fp3d-mc-x svg {
    width: 20px;
    height: 20px;
  }
  .fp3d-mc button:focus-visible {
    outline: 3px solid var(--fp3d-text);
    outline-offset: 2px;
  }
  /* a tap brought it: its button says what it does, over the whole card */
  .fp3d-holo.fp3d-mc-asked {
    grid-template-columns: 44px minmax(0, 1fr) 44px;
    width: 16rem;
    row-gap: 10px;
    padding: 10px 6px 12px 12px;
    z-index: 6;
    animation: mc-in 180ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .fp3d-mc-asked .fp3d-mc-text {
    max-width: none;
  }
  .fp3d-mc-asked .fp3d-mc-main {
    grid-row: 2;
    grid-column: 1 / -1;
    height: 56px;
    margin-inline-end: 6px;
    border-radius: 28px;
  }
  .fp3d-mc-asked .fp3d-mc-main > span {
    display: inline;
  }
  .fp3d-mc-screen {
    grid-column: 1 / -1;
    aspect-ratio: 16 / 9;
    margin: -2px 6px 0 0;
    border-radius: 12px;
    background: #0a0e15;
  }
  .fp3d-mc-asked .fp3d-mc-screen ~ .fp3d-mc-main {
    grid-row: 3;
  }
  @keyframes mc-in {
    from {
      opacity: 0;
    }
  }
  :host([contrast]) .fp3d-holo.fp3d-mc {
    border: 2px solid var(--fp3d-text);
  }
  :host([contrast]) .fp3d-mc-art,
  :host([contrast]) .fp3d-holo .fp3d-mc-main:not(.fp3d-mc-strong) {
    background: none;
    border: 1px solid var(--fp3d-text);
  }
`;
