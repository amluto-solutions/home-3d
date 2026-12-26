// A tile of the first screen as it is drawn (#813, #860): its sign, one or two lines, and how its button looks. The first
// screen itself (home-tiles.ts) and the page that arranges the tiles (tile-editor.ts) draw the same one.

import { css, html, nothing } from "lit";
import type { TileIcon, TileView } from "../home-tiles.ts";
import { isTall, noteShape } from "../whole-picture.ts";
import { ICON, icon } from "./view-icons.ts";

const SIGN: Record<TileIcon, keyof typeof ICON> = { bulb: "bulb", door: "door", heat: "heat", moon: "moon", covers: "covers", plug: "plug", play: "play", house: "house", scene: "scene" };

export interface FaceState {
  /** Where it stands on its page (tile-list.ts pagesOf). */
  place?: { row: number; col: number; full: boolean };
  /** It shows a button. */
  button?: boolean;
  /** "Tap again": what it says until the second tap. */
  again?: string | null;
  picture?: string | null;
}

/** The classes of a tile. */
export const faceClass = (v: TileView, s: FaceState): string =>
  ["tile", v.lit && "lit", v.warn && "warn", s.picture && "picture", s.button && "two", v.says && "says", s.again && "armed", s.place?.full ? "full" : s.place && !s.place.col && "start", s.place?.row && "under"].filter(Boolean).join(" ");

/** What stands in a tile: the sign, its place, the main line and the small one. */
export const faceBody = (v: TileView, again?: string | null) =>
  html`${v.mdi ? html`<ha-icon .icon=${`mdi:${v.mdi}`}></ha-icon>` : icon(ICON[SIGN[v.icon]], 24)}${v.place && !again ? html`<i class="place">${v.place}</i>` : nothing}<b>${v.title}</b>${again || v.detail ? html`<small aria-live=${again ? "polite" : nothing}>${again ?? v.detail.split(" · ").map((x) => html`<span>${x}</span>`)}</small>` : nothing}`;

/** The still of a camera, small at the end of its tile. */
export const facePicture = (src: string, failed: () => void) =>
  html`<img src=${src} alt="" draggable="false" ?data-tall=${isTall(src)} @load=${(e: Event) => (e.currentTarget as HTMLElement).toggleAttribute("data-tall", noteShape(src, e.currentTarget as HTMLImageElement) < 1)} @error=${failed} />`;

export const faceCss = css`
  :host {
    --line: color-mix(in srgb, var(--fp3d-text) 11%, transparent);
  }
  /* a short phone: the picture of the house keeps its room */
  @media (max-height: 700px) {
    :host {
      --tile-h: 60px;
    }
  }
  .tile {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-height: var(--tile-h, 72px);
    overflow: hidden;
  }
  /* two beside each other; a wide one, or one alone in its row, fills it */
  .tile.full {
    grid-column: 1 / -1;
  }
  .tile.start {
    border-inline-end: 1px solid var(--line);
  }
  .tile.under {
    border-top: 1px solid var(--line);
  }
  .tile:has(button.main:active) {
    background: color-mix(in srgb, var(--fp3d-text) 8%, transparent);
  }
  /* the sign, and beside it one or two short lines */
  .main {
    position: relative;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    column-gap: 12px;
    grid-template-rows: auto auto;
    align-content: center;
    align-items: center;
    justify-items: start;
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    padding: 8px 12px 8px 14px;
    text-align: start;
    -webkit-touch-callout: none;
    user-select: none;
  }
  .main > :is(svg, ha-icon) {
    grid-row: 1 / 3;
  }
  .main > :is(b, small, .place) {
    grid-column: 2;
  }
  /* one line alone stands in the middle */
  .main > b:last-child {
    grid-row: 1 / 3;
  }
  /* a thermostat says its room */
  .place {
    grid-row: 2;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-style: normal;
    font-size: min(0.8125rem, 18px);
    line-height: 1.3;
    color: var(--fp3d-muted);
  }
  .main:has(.place) small {
    display: none;
  }
  .main .place ~ b {
    grid-row: 1;
  }
  /* the title has what the button leaves, however long its word is */
  .tile.two {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .two .main {
    column-gap: 9px;
    padding-inline: 12px 2px;
  }
  .two:not(.says, .armed, .full) .main small {
    display: none;
  }
  .two:not(.says, .armed, .full) .main b {
    grid-row: 1 / 3;
  }
  .main svg {
    color: var(--fp3d-muted);
  }
  .main ha-icon {
    --mdc-icon-size: 24px;
    height: 24px;
    color: var(--fp3d-muted);
  }
  .lit .main :is(svg, ha-icon) {
    color: var(--fp3d-accent);
  }
  .armed {
    box-shadow: inset 0 0 0 2px var(--fp3d-accent);
  }
  .armed small {
    color: var(--fp3d-text);
    font-weight: 650;
  }
  .warn .main :is(svg, ha-icon, small) {
    color: var(--fp3d-warm, #ffb547);
  }
  b,
  small {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    unicode-bidi: plaintext;
  }
  b {
    /* very large text: as large as fits half a phone */
    font-size: min(1rem, 24px);
    line-height: 1.3;
    font-weight: 700;
  }
  /* a long name takes a second line: the main line is never cut */
  .main b {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    white-space: normal;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  /* whole parts only: "Closed", not "Closed · tap to …" */
  .main small {
    display: flex;
    flex-wrap: wrap;
    height: 1.3em;
  }
  .main small span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: pre;
  }
  .main small span + span::before {
    content: " · ";
  }
  small {
    font-size: min(0.8125rem, 18px);
    line-height: 1.3;
    color: var(--fp3d-muted);
  }
  .act {
    align-self: center;
    min-width: 46px;
    max-width: 110px;
    margin-inline-end: 8px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    height: 44px;
    padding: 0 9px;
    border-radius: 14px;
    font-size: 0.9375rem;
    font-weight: 700;
    background: color-mix(in srgb, var(--fp3d-accent) 20%, var(--fp3d-chrome-solid));
  }
  .act svg {
    display: none;
  }
  .act:is(.on, .undo) {
    box-shadow: inset 0 0 0 1.5px var(--fp3d-accent);
  }
  .act:focus-visible {
    outline-color: var(--fp3d-text);
  }
  /* the front door's picture: small, at the end of its tile */
  .tile.picture {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .picture .main {
    grid-area: 1 / 1 / 2 / 3;
    grid-template-columns: minmax(0, 1fr);
    padding-inline-end: 72px;
  }
  /* the picture is the sign */
  .picture .main > :is(svg, ha-icon) {
    display: none;
  }
  .picture .main > :is(b, small) {
    grid-column: 1;
  }
  img {
    grid-area: 1 / 2;
    align-self: center;
    z-index: 1;
    width: 54px;
    height: 48px;
    margin-inline-end: 10px;
    border-radius: 10px;
    object-fit: cover;
    pointer-events: none;
  }
  /* a doorbell's tall picture: the part where faces are (#844) */
  img[data-tall] {
    object-position: 50% 20%;
  }
  /* a narrow phone: "Lights and TVs off" in one piece */
  @media (max-width: 380px) {
    .main {
      column-gap: 8px;
      padding-inline: 10px 6px;
    }
    .two .main {
      column-gap: 7px;
      padding-inline: 8px 0;
    }
    .act {
      margin-inline-end: 6px;
    }
  }
  /* a small phone: a sign in place of the word, the title would be cut */
  @media (max-height: 700px) and (max-width: 500px) {
    .act {
      min-width: 48px;
      padding: 0 12px;
    }
    .act svg {
      display: block;
    }
    .act span {
      display: none;
    }
  }
  /* large text: the title needs the room of the button's word */
  @container (max-width: 18rem) {
    .act {
      min-width: 48px;
    }
    .act svg {
      display: block;
      margin: auto;
    }
    .act span {
      display: none;
    }
  }
  /* very large text: the words before the signs (rem here is the size the reader chose; the container is the card of tiles) */
  @container (max-width: 15rem) {
    .two .main {
      grid-template-columns: minmax(0, 1fr);
    }
    .two .main > :is(svg, ha-icon) {
      display: none;
    }
    .two .main > b {
      grid-column: 1;
    }
    .main b {
      font-size: 20px;
    }
    .main small,
    .place {
      font-size: 16px;
    }
  }
`;
