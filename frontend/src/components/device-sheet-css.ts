// The look of a device's sheet (components/device-sheet.ts): large calm shapes, one accent colour, all of it from the
// style's own tokens. The frame around it is sheet-frame.ts's.

import { css } from "lit";
import { frameCss } from "../sheet-frame.ts";
import { tokens } from "../styles.ts";
import { wholeCss } from "../whole-picture.ts";

export const sheetStyles = [
  tokens,
  frameCss,
  wholeCss,
  css`
    .body {
      flex: 0 1 auto;
      display: grid;
      gap: 14px;
      min-height: 0;
      overflow: hidden auto;
      overscroll-behavior: contain;
      /* room for the ring of the button that has the focus */
      margin: -4px;
      padding: 4px;
      /* a picture's height comes from the width of the sheet */
      container-type: inline-size;
      scrollbar-width: none;
    }
    :host([tall]) .body {
      flex: 1;
      align-content: start;
    }
    .act {
      flex: none;
    }
    .main {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      width: 100%;
      min-width: 0;
      min-height: 60px;
      padding: 8px 16px;
      border-radius: 20px;
      background: var(--sheet-key);
      font: 700 1.125rem/1.2 var(--fp3d-font);
      overflow-wrap: anywhere;
    }
    .strong {
      background: var(--fp3d-accent);
      color: var(--fp3d-accent-text);
    }
    .main:active,
    .chip:active,
    .round:active {
      background: var(--sheet-press);
    }
    .strong:active {
      background: color-mix(in srgb, var(--fp3d-accent) 82%, var(--fp3d-text));
    }
    [aria-disabled="true"] {
      color: var(--fp3d-muted);
      cursor: default;
    }
    .pair,
    .play {
      display: flex;
      gap: 10px;
      align-items: center;
    }
    footer {
      flex: none;
      display: flex;
      justify-content: space-between;
      gap: 12px;
      margin-top: -6px;
    }
    .more {
      min-height: 48px;
      padding: 0 4px;
      background: none;
      color: var(--fp3d-muted);
      font-size: 1rem;
      font-weight: 500;
    }
    .more:last-child {
      margin-inline-start: auto;
    }

    /* lamps */
    .colours {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 56px);
      justify-content: space-between;
      gap: 8px;
      padding: 4px;
    }
    .colour {
      aspect-ratio: 1;
      min-width: 0;
      padding: 0;
      border-radius: 50%;
      background: var(--c);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--fp3d-text) 22%, transparent);
    }
    .colour[aria-pressed="true"] {
      box-shadow: 0 0 0 3px var(--fp3d-chrome-solid), 0 0 0 6px var(--fp3d-accent);
    }
    .wheel {
      background: conic-gradient(#f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00);
    }

    /* heating */
    .heat {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 8px 0;
    }
    .round {
      flex: none;
      display: grid;
      place-items: center;
      width: 84px;
      height: 84px;
      padding: 0;
      border-radius: 50%;
      background: var(--sheet-key);
    }
    .round:disabled {
      opacity: 0.4;
      cursor: default;
    }
    .small {
      width: 60px;
      height: 60px;
    }
    output {
      flex: 1;
      min-width: 0;
      text-align: center;
      font: 700 3.5rem/1.1 var(--fp3d-title-font);
      font-variant-numeric: tabular-nums;
    }
    .word {
      font-size: 2rem;
      color: var(--fp3d-muted);
    }

    /* choices */
    .chips {
      display: flex;
      gap: 8px;
    }
    .parts {
      margin: 0 0 12px;
    }
    .chips .chip {
      flex: 1 1 0;
    }
    .wrap {
      flex-wrap: wrap;
    }
    .wrap .chip {
      flex: 1 1 30%;
    }
    .roll {
      overflow: auto hidden;
      scrollbar-width: none;
      margin: 0 -16px;
      padding: 3px 16px;
      touch-action: pan-x;
    }
    .roll .chip {
      flex: 0 0 auto;
      max-width: 240px;
    }
    .chip {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-width: 0;
      min-height: 48px;
      padding: 6px 14px;
      border-radius: 16px;
      background: var(--sheet-key);
      font-weight: 500;
      font-size: 1rem;
      line-height: 1.2;
      overflow-wrap: anywhere;
    }
    .chip[aria-pressed="true"] {
      background: var(--fp3d-text);
      color: var(--fp3d-chrome-solid);
      font-weight: 600;
    }
    .soft {
      margin: 0;
      color: var(--fp3d-muted);
      font-size: 0.875rem;
    }
    .ask {
      margin: 0;
      color: var(--fp3d-muted);
    }
    .rooms {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .rooms .chip {
      min-height: 56px;
    }

    /* what a device says */
    .tile {
      display: grid;
      align-content: center;
      gap: 2px;
      min-height: 96px;
      box-sizing: border-box;
      padding: 12px 22px;
      border-radius: 26px;
      background: var(--sheet-key);
    }
    .tile b {
      font: 700 2rem/1.15 var(--fp3d-title-font);
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }
    .tile span {
      color: var(--fp3d-muted);
    }
    .on {
      background: var(--fp3d-accent);
      color: var(--fp3d-accent-text);
    }
    .on span {
      color: inherit;
    }
    .shade {
      display: grid;
      height: min(216px, 30vh);
      width: min(200px, 60%);
      justify-self: center;
    }
    :host([tall]) .shade {
      height: 280px;
    }

    /* music */
    .now {
      display: flex;
      align-items: center;
      gap: 14px;
      min-height: 64px;
    }
    .art {
      flex: none;
      width: 64px;
      height: 64px;
      border-radius: 14px;
      object-fit: cover;
      /* behind the words, which so stay where they are when it comes */
      order: 1;
      margin-inline-start: auto;
      opacity: 0;
    }
    .art[data-here] {
      opacity: 1;
    }
    /* in the place of a picture that does not load (broken-picture.ts) */
    :not([data-no-picture]) > .else,
    [data-no-picture] > :is(.art, .cam > img) {
      display: none;
    }
    .now div {
      display: grid;
      min-width: 0;
    }
    .now b {
      font-weight: 600;
      font-size: 1.125rem;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
    }
    .now div span {
      color: var(--fp3d-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* pictures */
    .cam {
      position: relative;
      display: grid;
      place-items: center;
      height: min(56.25cqi, 46vh);
      border-radius: 22px;
      overflow: hidden;
      background: #0a0e15;
      color: #dfe6ee;
    }
    /* a doorbell's picture is tall: it gets the height for it */
    .cam[data-tall] {
      height: min(125cqi, 50vh);
    }
    .cam small {
      position: absolute;
      inset-inline-start: 12px;
      top: 10px;
      padding: 3px 10px;
      border-radius: 999px;
      background: rgba(0, 0, 0, 0.6);
      color: #fff;
      font-size: 0.8125rem;
      font-weight: 600;
    }
  `,
];
