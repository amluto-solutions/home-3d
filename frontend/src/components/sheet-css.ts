// The parts every page of the view's panel has (view-more.ts, tile-editor.ts): the header with its back arrow and its X, the
// search field, and the part that scrolls.

import { css } from "lit";

export const sheetCss = css`
  .scroll {
    /* never sideways: a tile that slid from the other column leaves its width behind (Chrome) */
    overflow: hidden auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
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
    font: 700 1.3125rem/1.2 var(--fp3d-title-font);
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
    flex: none;
    width: 48px;
    height: 48px;
    display: grid;
    place-items: center;
    border-radius: 50%;
  }
  .x {
    background: var(--soft);
  }
  .back {
    margin-inline: -8px 0;
  }
  :host(:dir(rtl)) .back svg {
    scale: -1 1;
  }
  :host(.phone) header {
    touch-action: none;
  }
  @media (hover: hover) {
    .ghost:hover {
      background: var(--hover);
    }
  }
`;
