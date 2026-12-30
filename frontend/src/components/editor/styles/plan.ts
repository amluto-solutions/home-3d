// The plan drawing: grid, rooms, walls, corners, drafts, snap guides and the hint bar.
// Part of the editor's styles (h3d-editor static styles, #202): the slices are applied in the order editor.ts lists them.

import { css, unsafeCSS } from "lit";
import { SURROUND_PLAN_CSS } from "../../../surround-plan.ts";

export const planStyles = css`
      svg.fp3d-plan {
        /* a pan moves the drawn plan before it is drawn anew (#387): what lay beyond its edge shows meanwhile */
        overflow: visible;
        clip-path: inset(var(--fp3d-margin, -33.34%));
        transform-origin: 0 0;
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        cursor: default;
      }
      /* while two fingers, a pan or the wheel move it (#828): a layer of its own, moved without painting */
      svg.fp3d-plan.fp3d-live {
        will-change: transform;
      }
      /* where fingers are the usual way it is one from the start: making the layer as the first zoom begins held that zoom up */
      @media (pointer: coarse) {
        :host(:not([data-away])) svg.fp3d-plan {
          will-change: transform;
        }
      }
      .fp3d-moving > :is(h3d-item-bar, h3d-vacuum-plan, .fp3d-ctx),
      svg.fp3d-holding ~ h3d-item-bar,
      .fp3d-holding :is(.fp3d-marks, .fp3d-dim) {
        visibility: hidden;
      }
      /* what a finger holds (#834): over the plan, in a layer of its own; the plan shows faintly where it stood */
      svg.fp3d-held {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        will-change: transform;
      }
      .fp3d-holding :is(.fp3d-furn-sel, .fp3d-device-sel) {
        opacity: 0.3;
      }
      .fp3d-held-dim {
        paint-order: stroke;
        stroke: var(--fp3d-bg);
        stroke-width: 4;
      }
      .fp3d-held-way {
        stroke: var(--fp3d-accent);
        stroke-width: 1.5;
        stroke-dasharray: 5 5;
      }
      /* a name in Hebrew or Arabic keeps its own order (#770) */
      .fp3d-plan text {
        unicode-bidi: plaintext;
      }
      /* empty plan can be dragged to pan it (#233) */
      svg.fp3d-tool-select,
      svg.fp3d-tool-furniture,
      svg.fp3d-tool-roof,
      svg.fp3d-tool-energy {
        cursor: grab;
      }
      svg.fp3d-plan.fp3d-panning,
      svg.fp3d-plan.fp3d-panning * {
        cursor: grabbing !important;
      }
      svg.fp3d-tool-rect,
      svg.fp3d-tool-polygon {
        cursor: crosshair;
      }
      .fp3d-grid-minor {
        fill: none;
        stroke: rgba(55, 224, 255, 0.05);
        stroke-width: 1;
      }
      .fp3d-grid-major {
        fill: none;
        stroke: rgba(91, 124, 255, 0.16);
        stroke-width: 1;
      }
      .fp3d-origin {
        fill: rgba(91, 124, 255, 0.5);
      }
      .fp3d-ghost {
        fill: none;
        stroke: rgba(138, 155, 184, 0.35);
        stroke-dasharray: 4 4;
      }
      .fp3d-wall {
        fill: #1b2a47;
      }
      .fp3d-wall-ext {
        fill: #22345a;
      }
      .fp3d-room {
        fill: rgba(55, 224, 255, 0.05);
        stroke: rgba(55, 224, 255, 0.75);
        stroke-width: 1.5;
        stroke-linejoin: round;
        cursor: pointer;
      }
      .fp3d-room:hover {
        fill: rgba(55, 224, 255, 0.09);
      }
      .fp3d-room-sel {
        fill: rgba(55, 224, 255, 0.14);
        stroke: var(--fp3d-accent);
        stroke-width: 2.5;
      }
      /* a dark edge round the letters: readable on furniture and badges too (#834) */
      :is(.fp3d-room-name, .fp3d-room-area) {
        paint-order: stroke;
        stroke: var(--fp3d-bg);
        stroke-width: 5;
        stroke-linejoin: round;
      }
      .fp3d-room-name {
        fill: var(--fp3d-text);
        font: 600 13px var(--fp3d-title-font);
        text-anchor: middle;
      }
      .fp3d-label-grip {
        cursor: move;
      }
      .fp3d-label-grip circle:not(.fp3d-hit) {
        fill: var(--fp3d-bg);
        stroke: var(--fp3d-soft);
      }
      .fp3d-label-grip path {
        stroke: var(--fp3d-muted);
        stroke-width: 1.6;
      }
      .fp3d-room-area {
        fill: var(--fp3d-muted);
        font: 500 11.5px var(--fp3d-font);
        text-anchor: middle;
        font-variant-numeric: tabular-nums;
      }
      .fp3d-dim {
        fill: var(--fp3d-accent);
        font: 600 11.5px var(--fp3d-font);
        text-anchor: middle;
        font-variant-numeric: tabular-nums;
        paint-order: stroke;
        stroke: var(--fp3d-bg);
        stroke-width: 3px;
      }
      .fp3d-vertex circle:not(.fp3d-hit) {
        fill: var(--fp3d-bg);
        stroke: var(--fp3d-accent);
        stroke-width: 2;
      }
      .fp3d-vertex-sel circle:not(.fp3d-hit) {
        fill: var(--fp3d-accent);
      }
      .fp3d-vertex,
      .fp3d-mid {
        cursor: grab;
      }
      .fp3d-place-ghost {
        fill: color-mix(in srgb, var(--fp3d-accent) 18%, transparent);
        stroke: var(--fp3d-accent);
        stroke-width: 1.5;
        stroke-dasharray: 5 4;
        pointer-events: none;
      }
      .fp3d-place-ghost-wall {
        stroke-dasharray: none;
        fill: color-mix(in srgb, var(--fp3d-accent) 30%, transparent);
      }
      .fp3d-place-label {
        font-size: 11px;
        fill: var(--fp3d-accent);
        paint-order: stroke;
        stroke: var(--fp3d-card, #fff);
        stroke-width: 3px;
        pointer-events: none;
      }
      .fp3d-placing {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin: 8px 0;
        padding: 8px 10px;
        border: 1px solid var(--fp3d-accent);
        border-radius: 10px;
      }
      .fp3d-placing span {
        flex: 1 1 100%;
      }
      .fp3d-hit {
        fill: transparent;
      }
      .fp3d-mid circle:not(.fp3d-hit) {
        fill: rgba(91, 124, 255, 0.35);
        stroke: var(--fp3d-soft);
      }
      .fp3d-mid path {
        stroke: var(--fp3d-text);
        stroke-width: 1.5;
      }
      .fp3d-draft {
        fill: rgba(255, 181, 71, 0.08);
        stroke: var(--fp3d-warm);
        stroke-width: 2;
        stroke-dasharray: 6 4;
      }
      polyline.fp3d-draft {
        fill: none;
      }
      .fp3d-draft-pt {
        fill: var(--fp3d-warm);
      }
      .fp3d-draft-first {
        fill: transparent;
        stroke: var(--fp3d-warm);
        stroke-width: 2;
      }
      .fp3d-cursor {
        fill: var(--fp3d-warm);
      }
      .fp3d-kerb line {
        stroke: var(--fp3d-accent, #37e0ff);
        stroke-width: 2;
        stroke-dasharray: 6 5;
      }
      .fp3d-kerb circle {
        fill: none;
        stroke: var(--fp3d-accent, #37e0ff);
        stroke-width: 2.5;
      }
      .fp3d-guide {
        stroke: rgba(255, 95, 210, 0.55);
        stroke-dasharray: 3 5;
      }
      .fp3d-snap {
        fill: none;
        stroke: #ff5fd2;
        stroke-width: 2;
      }
      /* snap guides while placing or dragging (#143) */
      .fp3d-snapline {
        stroke: var(--fp3d-accent);
        stroke-width: 1;
        stroke-dasharray: 4 3;
      }
      .fp3d-snaplabel {
        fill: var(--fp3d-accent);
        font: 600 11px var(--fp3d-font);
        paint-order: stroke;
        stroke: var(--fp3d-bg);
        stroke-width: 3px;
      }
      /* zoom and fit buttons on the plan (#234): right edge, half way down, clear of the hint bar */
      .fp3d-nav {
        position: absolute;
        right: 10px;
        top: 50%;
        transform: translateY(-50%);
        z-index: 2;
        display: flex;
        flex-direction: column;
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
        overflow: hidden;
      }
      .fp3d-nav-btn {
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        padding: 0;
        border: 0;
        border-bottom: 1px solid var(--fp3d-line);
        background: none;
        color: var(--fp3d-text);
        font: 600 20px/1 var(--fp3d-font);
        cursor: pointer;
        touch-action: manipulation;
      }
      .fp3d-nav-btn:last-child {
        border-bottom: 0;
      }
      .fp3d-nav-btn:hover,
      .fp3d-nav-btn:focus-visible {
        background: color-mix(in srgb, var(--fp3d-accent) 18%, transparent);
      }
      /* the hint bar (#96): a readable strip on its own background, not a faint line on the grid */
      .fp3d-hint {
        position: absolute;
        left: 12px;
        bottom: 10px;
        max-width: calc(100% - 24px);
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 7px 8px 7px 14px;
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
        font-size: 14px;
        line-height: 1.35;
        color: var(--fp3d-text);
        pointer-events: none;
      }
      /* a line with something to press (#834): what is locked, what waits for a tap, a change with its Undo */
      .fp3d-say {
        z-index: 4;
        padding-inline-end: 4px;
      }
      /* two things to press: under the words where the line is narrow (#943) */
      .fp3d-say:has(> .fp3d-say-btn + .fp3d-say-btn) {
        flex-wrap: wrap;
        row-gap: 4px;
      }
      .h3d-editor .fp3d-say:has(> .fp3d-say-btn + .fp3d-say-btn) > .fp3d-hint-text {
        flex: 1 0 100%;
      }
      .fp3d-say-btn {
        flex: none;
        pointer-events: auto;
        min-height: 32px;
        padding: 0 12px;
        border: 0;
        border-radius: 9px;
        background: color-mix(in srgb, var(--fp3d-accent) 18%, transparent);
        color: var(--fp3d-text);
        font: 600 14px var(--fp3d-font);
        cursor: pointer;
      }
      @media (pointer: coarse) {
        /* at the top: the sheet and the hand are below */
        .fp3d-canvas-wrap .fp3d-hint.fp3d-say {
          top: 10px;
          bottom: auto;
          left: 50%;
          right: auto;
          width: max-content;
          max-width: calc(100% - 24px);
          transform: translateX(-50%);
          padding: 4px 4px 4px 14px;
        }
        .fp3d-say-btn {
          min-height: 44px;
        }
      }
      /* a plan an AI agent left (#696): a quiet line at the top, clear of the hint and the zoom buttons */
      h3d-agent-line {
        position: absolute;
        left: 50%;
        top: 10px;
        transform: translateX(-50%);
        z-index: 3;
        width: max-content;
        max-width: calc(100% - 24px);
      }
      /* a better match in a pack that is not here, after an import (#732): the same place and look */
      .fp3d-better {
        position: absolute;
        left: 50%;
        top: 10px;
        transform: translateX(-50%);
        z-index: 3;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 8px;
        width: max-content;
        max-width: calc(100% - 24px);
        box-sizing: border-box;
        padding: 6px 8px 6px 14px;
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
        font-size: 14px;
        line-height: 1.35;
        color: var(--fp3d-text);
      }
      .fp3d-better > span {
        margin-inline-end: 6px;
      }
      .fp3d-phone .fp3d-better > span {
        flex: 1 0 100%;
      }
      /* on a phone under the floor chip, beside the zoom buttons */
      .fp3d-phone .fp3d-better,
      .fp3d-phone h3d-agent-line {
        left: 16px;
        top: 60px;
        transform: none;
        max-width: calc(100% - 96px);
      }
      /* the warnings button stands under the floor chip: the message comes below it, and in the house, where the views
         stand on the other side, at the bottom beside the star and the search (the hint waits) */
      .fp3d-phone .fp3d-better {
        top: 110px;
      }
      .fp3d-phone .fp3d-house ~ .fp3d-better {
        inset: auto 12px 12px 66px;
        width: auto;
        max-width: none;
      }
      .fp3d-phone .fp3d-better ~ .fp3d-hint:not(.fp3d-say),
      .fp3d-phone .fp3d-house ~ .fp3d-better:has(~ .fp3d-say) {
        display: none;
      }
      /* the empty home's checklist (#193): where the hint pill sits, bigger, with the next step as the main button */
      .fp3d-start {
        position: absolute;
        left: 12px;
        bottom: 10px;
        max-width: min(420px, calc(100% - 24px));
        box-sizing: border-box;
        padding: 14px 16px;
        border: 1px solid var(--fp3d-accent);
        border-radius: 12px;
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
        color: var(--fp3d-text);
      }
      .fp3d-start h3 {
        margin: 0 0 8px;
        font-size: 15px;
      }
      .fp3d-start ol {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 8px;
      }
      .fp3d-start li {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 14px;
      }
      .fp3d-start-text {
        flex: 1;
      }
      .fp3d-start-mark {
        flex: none;
        width: 20px;
        height: 20px;
        box-sizing: border-box;
        border: 1.5px solid var(--fp3d-line);
        border-radius: 50%;
        display: grid;
        place-items: center;
        font-size: 12px;
        line-height: 1;
      }
      .fp3d-start-done .fp3d-start-mark {
        background: var(--fp3d-accent);
        border-color: var(--fp3d-accent);
        color: var(--fp3d-on-accent, #fff);
      }
      .fp3d-start-done .fp3d-start-text {
        color: var(--fp3d-muted);
        text-decoration: line-through;
      }
      .fp3d-start-or {
        margin: 12px 0 6px;
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .fp3d-start-alt {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .fp3d-hint-first {
        border-color: var(--fp3d-accent);
        font-weight: 600;
      }
      .fp3d-hint-help {
        flex: none;
        pointer-events: auto;
        font: inherit;
        font-size: 12px;
        font-weight: 600;
        color: var(--fp3d-muted);
        background: none;
        border: 1px solid var(--fp3d-line);
        border-radius: 999px;
        padding: 3px 10px;
        cursor: pointer;
      }
      .fp3d-hint-help:hover {
        color: var(--fp3d-text);
        border-color: var(--fp3d-accent);
      }
      /* the points of a drawn outline (#395): a 44 px target on touch, a ring when the keyboard is on one */
      .fp3d-vertex:focus,
      .fp3d-mid:focus {
        outline: none;
      }
      .fp3d-vertex:focus-visible circle:not(.fp3d-hit) {
        stroke: var(--fp3d-text);
        stroke-width: 3;
      }
      @media (pointer: coarse) {
        .fp3d-vertex .fp3d-hit,
        .fp3d-mid .fp3d-hit {
          r: 22px;
        }
      }
      /* the neighbourhood from the map under the plan (#463) */
      .fp3d-canvas-wrap > .fp3d-osm-credit {
        position: absolute;
        right: 8px;
        top: 6px;
        z-index: 2;
        font-size: 10px;
        color: var(--fp3d-muted);
        opacity: 0.7;
        text-decoration: none;
      }
      .fp3d-canvas-wrap > .fp3d-osm-credit:hover,
      .fp3d-canvas-wrap > .fp3d-osm-credit:focus-visible {
        opacity: 1;
        text-decoration: underline;
      }
      ${unsafeCSS(SURROUND_PLAN_CSS)}
`;
