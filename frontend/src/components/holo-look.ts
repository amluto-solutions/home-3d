// Two things of the floating cards that hold for every kind of them (#799), a sheet that comes with the
// cards' lazy chunk (view-cards.ts): under High contrast they are black with a white line like every other surface, and
// their buttons keep a size a finger or a mouse hits, however small the card is drawn (--inv: one pixel on the screen,
// holo-place.ts).
import { css } from "lit";
import { mediaCss } from "./media-card.ts";
import { wholeCss } from "../whole-picture.ts";

const holoLook = css`
  .fp3d-holo-media-controls button {
    flex: none;
    width: calc(36px * var(--inv, 1));
    height: calc(36px * var(--inv, 1));
    padding: 0;
  }
  @media (pointer: coarse) {
    .fp3d-holo-media-controls button {
      width: calc(44px * var(--inv, 1));
      height: calc(44px * var(--inv, 1));
    }
  }
  /* the name is the card's button for a screen reader and the keyboard: as high as a finger, into the card's padding */
  button.fp3d-holo-htext {
    align-self: stretch;
    align-content: center;
    margin-block: -12px -8px;
    padding-block: 12px 8px;
  }
  :host([contrast]) .fp3d-holo:not(.fp3d-holo-bin) {
    background: var(--fp3d-chrome-solid);
    border-color: var(--fp3d-line);
    box-shadow: none;
    color: var(--fp3d-text);
    text-shadow: none;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
  :host([contrast]) :is(.fp3d-holo-sheen, .fp3d-holo-scan) {
    display: none;
  }
  :host([contrast]) .fp3d-holo:not(.fp3d-holo-bin) .fp3d-holo-head {
    color: var(--fp3d-text);
  }
  :host([contrast]) .fp3d-holo-cover {
    box-shadow: none;
  }
  :host([contrast]) .fp3d-holo-cover-none {
    background: none;
    color: var(--fp3d-text);
  }
  :host([contrast]) .fp3d-holo-media-controls button {
    border-color: var(--fp3d-line);
    background: none;
    color: var(--fp3d-text);
  }
  :host([contrast]) .fp3d-holo-link line {
    stroke: var(--fp3d-text);
    filter: none;
  }
  :host([contrast]) .fp3d-holo-link circle {
    fill: var(--fp3d-text);
    stroke: var(--fp3d-text);
    filter: none;
  }
  ${mediaCss}
  ${wholeCss}
`;

/** Puts the sheet after the 3D view's own ones. */
export function addHoloLook(root: ShadowRoot): void {
  const sheet = holoLook.styleSheet;
  if (sheet) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    return;
  }
  const style = document.createElement("style");
  style.textContent = holoLook.cssText;
  root.appendChild(style);
}
