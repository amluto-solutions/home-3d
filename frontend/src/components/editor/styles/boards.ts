// The list of consumer units and circuits in the energy tool (#871).
// Part of the editor's styles (h3d-editor static styles, #202): the slices are applied in the order editor.ts lists them.

import { css } from "lit";

export const boardStyles = css`
      /* "Boards and circuits" (#871): a tree; the open row carries its fields under it */
      .fp3d-tree {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin: 6px 0;
      }
      .fp3d-tree-item {
        position: relative;
        margin-inline-start: calc(var(--depth, 0) * 14px);
      }
      /* a thin line down from every unit to what hangs on it */
      .fp3d-tree-item:not([style*="--depth:0"])::before {
        content: "";
        position: absolute;
        inset-block: -4px 0;
        inset-inline-start: -8px;
        border-inline-start: 1px solid var(--fp3d-line);
      }
      .fp3d-tree-row {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: 100%;
        min-height: 44px;
        padding: 6px 28px 6px 10px;
        border: 1px solid color-mix(in srgb, var(--fp3d-line) 55%, transparent);
        border-radius: 10px;
        background: none;
        color: var(--fp3d-text);
        font: inherit;
        font-size: 13.5px;
        text-align: start;
        cursor: pointer;
      }
      .fp3d-tree-board > .fp3d-tree-row {
        border-color: var(--fp3d-line);
        font-weight: 600;
      }
      .fp3d-tree-row:hover {
        background: color-mix(in srgb, var(--fp3d-accent) 8%, transparent);
      }
      .fp3d-tree-row[aria-expanded="true"] {
        border-color: var(--fp3d-accent);
        background: color-mix(in srgb, var(--fp3d-accent) 16%, transparent);
      }
      .fp3d-tree-name {
        min-width: 0;
        overflow-wrap: anywhere;
      }
      .fp3d-tree-name small {
        display: block;
        font-size: 12px;
        font-weight: 400;
        color: var(--fp3d-muted);
      }
      .fp3d-tree b {
        flex: none;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }
      .fp3d-tree-open {
        --fp3d-field-min: 44px;
        margin: 4px 0 8px;
        padding: 4px 10px 8px;
        border-inline-start: 2px solid var(--fp3d-accent);
      }
      /* (the fold round the tree is open: its own arrow only) */
      .fp3d-tree .fp3d-tree-row > .fp3d-fold-chev {
        transform: translateY(-50%);
      }
      .fp3d-tree .fp3d-tree-row[aria-expanded="true"] > .fp3d-fold-chev {
        transform: translateY(-50%) rotate(90deg);
      }
      /* nobody measures it: a line, no button */
      .fp3d-tree-rest {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        min-height: 32px;
        align-items: center;
        padding: 0 28px 0 11px;
        font-size: 13.5px;
        color: var(--fp3d-muted);
      }
      .fp3d-tree-open input:not([type="checkbox"]),
      .fp3d-tree-open select,
      .fp3d-tree-open .fp3d-btn {
        box-sizing: border-box;
        min-height: 44px;
      }
      .fp3d-tree-delete {
        margin-top: 20px;
      }
      .fp3d-tree-delete > .fp3d-btn {
        min-height: 44px;
      }
      .fp3d-tree-leaf {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: 2px 10px;
        padding: 6px 0;
        border-top: 1px solid var(--fp3d-line);
      }
      .fp3d-tree-leaf > .fp3d-field {
        grid-column: 1 / -1;
      }
      .fp3d-tree-go {
        min-height: 44px;
        padding: 0;
        border: 0;
        background: none;
        color: var(--fp3d-text);
        font: inherit;
        text-align: start;
        text-decoration: underline;
        text-decoration-color: var(--fp3d-line);
        text-underline-offset: 3px;
        cursor: pointer;
      }
      /* its ring stands in the plan */
      .fp3d-tree-go[aria-pressed="true"] {
        font-weight: 650;
        text-decoration-color: var(--fp3d-accent);
        text-decoration-thickness: 2px;
      }
      .fp3d-tree-tip {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin: 6px 0;
        padding: 8px 10px;
        border: 1px solid var(--fp3d-line);
        border-radius: 10px;
        font-size: 13px;
      }
      .fp3d-tree-tip > .fp3d-btn {
        flex: none;
      }
`;
