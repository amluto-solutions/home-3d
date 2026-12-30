// The phone editor (#250, editor/phone.ts): the plan fills the screen between the header and the bottom bar, the floor
// menu floats as a chip, the toolbar's menus open as sheets above the bar, the side panel is the details sheet (also on
// a tablet held upright, .fp3d-sheeted, under its toolbar row).
// Part of the editor's styles (h3d-editor static styles, #202): the slices are applied in the order editor.ts lists them.
// Class rules (.fp3d-phone), not a media query: the editor sets the class from the same width rule (phone.ts).

import { css } from "lit";

export const phoneStyles = css`
      /* the bar is 60 px plus the safe area under it, at least 16 px (the Home Assistant app on Android often reports
         0); the panel already ends above Home Assistant's own inset, so only what is left of the screen's is added */
      .h3d-editor.fp3d-phone {
        --fp3d-bar-h: 76px;
        --fp3d-bar-h: calc(60px + max(16px, env(safe-area-inset-bottom, 0px) - var(--safe-area-inset-bottom, 0px)));
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr) auto;
        height: 100%;
        overflow: hidden;
      }
      /* the keyboard is up: the bar steps aside, the sheet sits on the keyboard */
      .h3d-editor.fp3d-phone.fp3d-typing {
        --fp3d-bar-h: 0px;
      }
      .fp3d-phone.fp3d-typing > h3d-phone-bar {
        display: none;
      }
      .fp3d-phone > h3d-phone-bar {
        grid-row: 2;
        min-height: var(--fp3d-bar-h);
      }
      /* something is being moved: the bar stays, but a second finger presses nothing in it */
      :host([data-dragging]) .fp3d-phone > h3d-phone-bar {
        pointer-events: none;
      }
      .fp3d-phone > .fp3d-main {
        grid-row: 1;
      }
      .h3d-editor.fp3d-sheeted .fp3d-canvas-wrap {
        min-height: 0;
      }
      /* a tablet held upright keeps its toolbar row; the plan fills the rest and the sheet comes up over it */
      .h3d-editor.fp3d-sheeted:not(.fp3d-phone) {
        --fp3d-bar-h: 0px;
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
        height: 100%;
        overflow: hidden;
      }
      /* the toolbar row is not drawn: its floor menu floats as a chip, its Build and Outside menus open above the bar */
      .fp3d-phone > .fp3d-toolbar,
      .fp3d-phone .fp3d-seg-tools,
      .fp3d-phone .fp3d-seg-tools > .fp3d-menu-wrap {
        display: contents;
      }
      .fp3d-phone > .fp3d-toolbar > :not(.fp3d-seg-floor):not(.fp3d-seg-tools):not(.fp3d-seg-views):not(.fp3d-warn):not(.fp3d-pick-tip),
      .fp3d-phone .fp3d-seg-tools > button,
      .fp3d-phone .fp3d-seg-tools > .fp3d-menu-wrap > button {
        display: none;
      }
      /* the floor chip: top left, clear of the 16 px edge strip left for the system's swipes */
      .fp3d-phone .fp3d-seg-floor {
        position: absolute;
        top: 8px;
        left: 16px;
        z-index: 22;
        max-width: calc(100% - 150px);
      }
      .fp3d-phone .fp3d-seg-floor .fp3d-menu-wrap > button {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 44px;
        max-width: 100%;
        padding: 0 12px;
        border: 1px solid var(--fp3d-line);
        border-radius: var(--fp3d-radius-control, 6px);
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
        color: var(--fp3d-text);
        font: inherit;
        font-size: 14px;
        font-weight: 600;
        white-space: nowrap;
      }
      /* Plan / 3D (#907): across from the floor chip */
      .fp3d-phone .fp3d-seg-views {
        position: absolute;
        top: 8px;
        right: 12px;
        z-index: 22;
        background: var(--fp3d-chrome-solid);
        box-shadow: var(--fp3d-shadow);
      }
      .fp3d-phone > .fp3d-toolbar > .fp3d-seg-views > button {
        min-width: 44px;
        min-height: 40px;
        justify-content: center;
      }
      .fp3d-phone .fp3d-seg-floor .fp3d-menu-label {
        display: none;
      }
      .fp3d-phone .fp3d-warn {
        position: absolute;
        top: 60px;
        left: 16px;
        z-index: 22;
        padding: 4px 10px;
        border-radius: 8px;
        background: var(--fp3d-chrome-solid);
      }
      .fp3d-phone .fp3d-pick-tip {
        left: 50% !important;
        top: auto !important;
        bottom: calc(var(--fp3d-bar-h) + 12px);
        white-space: normal;
        max-width: calc(100% - 32px);
      }
      .fp3d-phone .fp3d-pick-tip::before {
        display: none;
      }
      .fp3d-phone .fp3d-tool-note {
        top: 60px;
      }
      /* Build and Outside: a sheet above the bar */
      .fp3d-phone .fp3d-seg-tools .fp3d-menu {
        top: auto;
        left: 0;
        right: 0;
        bottom: var(--fp3d-bar-h);
        z-index: 31;
        min-width: 0;
        max-height: 70%;
        padding: 8px 8px 12px;
        border-width: 1px 0 0;
        border-radius: 14px 14px 0 0;
        box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.5);
      }
      .fp3d-phone .fp3d-seg-tools .fp3d-menu-veil {
        background: rgba(2, 6, 14, 0.45);
      }
      .fp3d-phone .fp3d-menu .fp3d-menu-item,
      .fp3d-phone .fp3d-menu .fp3d-chip {
        min-height: 44px;
      }
      /* the zoom buttons: top right, out of the sheet's way */
      .fp3d-sheeted .fp3d-nav {
        top: 8px;
        right: 16px;
        transform: none;
      }
      /* (a phone has the Plan / 3D switch there) */
      .fp3d-phone .fp3d-nav {
        top: 64px;
        right: 12px;
      }
      /* a phone on its side: the three buttons beside each other, clear of the sheet */
      @media (max-height: 480px) {
        .fp3d-sheeted .fp3d-nav {
          flex-direction: row;
        }
      }
      /* the hint: one line, only while nothing is chosen (editor/toolbar.ts renderHint) */
      /* under the floor chip, clear of the zoom buttons (#834) */
      .fp3d-phone :is(.fp3d-canvas-wrap, .fp3d-editor-3d) .fp3d-hint.fp3d-say {
        inset: 60px auto auto 16px;
        width: max-content;
        max-width: calc(100% - 96px);
        transform: none;
      }
      /* under the counter of the warnings, when there is one */
      .fp3d-phone:has(> .fp3d-toolbar > .fp3d-warn) .fp3d-canvas-wrap .fp3d-hint.fp3d-say,
      .fp3d-phone .fp3d-editor-3d .fp3d-hint.fp3d-say {
        top: 116px;
      }
      /* (beside "Colours") */
      .fp3d-phone .fp3d-editor-3d .fp3d-hint.fp3d-say {
        max-width: calc(100% - 146px);
      }
      /* at the bottom right, clear of the star and the search, over the resting sheet (editor/touch.ts noteLow) */
      .fp3d-phone.fp3d-phone :is(.fp3d-canvas-wrap, .fp3d-editor-3d) .fp3d-hint.fp3d-say.fp3d-say-low {
        inset: auto 12px 10px auto;
        max-width: calc(100% - 82px);
      }
      .fp3d-over-peek .fp3d-canvas-wrap .fp3d-hint.fp3d-say.fp3d-say-low.fp3d-say-low {
        bottom: calc(var(--fp3d-peek) + 10px);
      }
      .fp3d-phone .fp3d-hint {
        left: 16px;
        right: 16px;
        bottom: 8px;
        max-width: none;
        font-size: 13px;
        padding: 4px 4px 4px 12px;
      }
      .fp3d-phone .fp3d-hint-text {
        flex: 1;
        min-width: 0;
        /* whole sentences (#834): a cut one says nothing */
        white-space: normal;
        line-height: 1.3;
      }
      .fp3d-phone .fp3d-hint-hide {
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        padding: 0;
        border: 0;
      }
      .fp3d-phone .fp3d-start {
        left: 16px;
        right: 16px;
        bottom: 8px;
        max-width: none;
      }
      /* the details sheet: a named region with peek, half and full heights over the plan, above the bar */
      .h3d-editor.fp3d-sheeted > .fp3d-sheet {
        position: absolute;
        left: 0;
        right: 0;
        bottom: var(--fp3d-bar-h);
        z-index: 25;
        display: flex;
        flex-direction: column;
        gap: 0;
        padding: 0;
        overflow: hidden;
        max-height: calc(100% - var(--fp3d-bar-h) - 8px);
        border: 0;
        border-top: 1px solid var(--fp3d-line);
        border-radius: 14px 14px 0 0;
        box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.5);
        transition: height 0.2s ease;
      }
      .fp3d-sheeted > .fp3d-sheet[data-sheet="half"] {
        height: 45%;
      }
      .fp3d-sheeted > .fp3d-sheet[data-sheet="full"] {
        height: calc(100% - var(--fp3d-bar-h) - 8px);
      }
      /* under a toolbar row (a tablet held upright, a phone held sideways) the full sheet stops below it */
      .h3d-editor.fp3d-sheeted:not(.fp3d-phone) > .fp3d-sheet {
        max-height: calc(100% - var(--fp3d-toolbar-h, 52px) - 16px);
      }
      .fp3d-sheeted:not(.fp3d-phone) > .fp3d-sheet[data-sheet="full"] {
        height: calc(100% - var(--fp3d-toolbar-h, 52px) - 16px);
      }
      .fp3d-sheet-head {
        flex: none;
        touch-action: none;
      }
      /* the grab bar sizes the sheet (#420, CONS-9): the whole width is the button, 44 px with the row under it (#834) */
      .fp3d-sheet-grab {
        position: relative;
        display: block;
        width: 100%;
        height: 24px;
        margin: 0;
        padding: 0;
        border: 0;
        border-radius: 12px;
        background: none;
        cursor: pointer;
      }
      .fp3d-sheet-grab::before {
        content: "";
        display: block;
        width: 40px;
        height: 4px;
        margin: 0 auto;
        border-radius: 2px;
        background: var(--fp3d-muted);
        opacity: 0.7;
      }
      .fp3d-sheet-grab:focus-visible {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: -2px;
      }
      .fp3d-sheet-row {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 2px 14px 10px;
      }
      .fp3d-sheet-title {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .fp3d-sheet-title b {
        font-size: 15px;
      }
      /* the panel's own header as the sheet's title row: name and "kind · place" on one line, lock, "⋯", Close */
      .fp3d-sheet-own {
        align-items: flex-start;
        padding: 0 10px 8px 14px;
      }
      .fp3d-sheet-own > .fp3d-panel-head {
        flex: 1;
        min-width: 0;
        position: static;
        margin: 0;
        padding: 0;
        background: none;
        border: 0;
        box-shadow: none;
        align-items: center;
      }
      .fp3d-sheet-own .fp3d-item-title {
        display: flex;
        align-items: baseline;
        gap: 6px;
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
      }
      .fp3d-sheet-own .fp3d-item-title h2 {
        flex: 0 1 auto;
        min-width: 0;
        font-size: 15px;
      }
      /* the name first: its kind and place give way (#943) */
      .fp3d-sheet-own .fp3d-item-title .fp3d-sub {
        flex: 0 9999 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .fp3d-sheet-own .fp3d-item-title .fp3d-sub::before {
        content: "· ";
      }
      .fp3d-sheet-own .fp3d-icon-btn {
        min-width: 44px;
        min-height: 44px;
      }
      .fp3d-phone .fp3d-sheet-hint {
        display: block;
        overflow: visible;
        text-overflow: clip;
        white-space: normal;
        font-size: 12.5px;
        color: var(--fp3d-muted);
      }
      /* drawing by measure in the sheet (#301): the hint is in the sheet header; the length box and the arrows share a row */
      .fp3d-phone .fp3d-measure-hint {
        display: none;
      }
      .fp3d-phone .fp3d-measure-row {
        flex-direction: row;
        align-items: flex-end;
      }
      .fp3d-phone .fp3d-measure-len {
        flex: 1;
        min-width: 0;
      }
      .fp3d-phone .fp3d-arrows {
        grid-template-columns: repeat(4, var(--fp3d-touch, 44px));
        grid-template-areas: "left down up right";
        gap: 4px;
      }
      .fp3d-sheet-close {
        flex: none;
        min-height: 44px;
      }
      .fp3d-sheet-close {
        min-width: 44px;
        display: grid;
        place-items: center;
      }
      .fp3d-sheet-body {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
        display: flex;
        flex-direction: column;
        gap: 18px;
        /* the last row clears the bottom bar (#396) */
        padding: 4px 14px calc(24px + var(--fp3d-bar-h, 0px));
        scroll-padding-bottom: calc(24px + var(--fp3d-bar-h, 0px));
      }
      /* "Back to the floor" is a small link here, so the name and area come first (#262) */
      .fp3d-sheet-body > .fp3d-nav-row {
        margin: -6px 0 -16px;
      }
      .fp3d-sheet-body > .fp3d-back {
        align-self: flex-start;
        min-height: 32px;
        margin-bottom: -10px;
        padding: 2px 10px;
        font-size: 13px;
      }
      .fp3d-sheet[data-sheet="peek"] > .fp3d-sheet-body {
        display: none;
      }
      /* 3D on a phone (#263, #907): the 3D view takes the whole plan area; the plan stays laid out under it, so it is
         where it was when the 3D view closes, and comes over it while a tool draws on it */
      .fp3d-phone .fp3d-stage-pair.fp3d-split {
        position: relative;
      }
      .fp3d-phone .fp3d-split > .fp3d-editor-3d {
        position: absolute;
        inset: 0;
        z-index: 6;
        border: 0;
        min-width: 0;
      }
      .fp3d-phone .fp3d-split > .fp3d-canvas-wrap {
        flex: 1 1 auto;
      }
      /* the floor chip and the Plan / 3D switch float along the top: the wall switch goes under them */
      .fp3d-phone .fp3d-3d-walls {
        top: 64px;
        left: auto;
        right: 12px;
      }
      .fp3d-phone .fp3d-split-handle {
        display: none;
      }
      @media (prefers-reduced-motion: reduce) {
        .h3d-editor.fp3d-sheeted > .fp3d-sheet,
        .fp3d-phone > h3d-phone-bar {
          transition: none;
        }
      }
      /* ---- the library beside the house (#912, #915; editor/lib-dock.ts): it takes the first column, the panel lies over the house */
      .h3d-editor.h3d-editor:has(> .fp3d-dock),
      .h3d-editor.h3d-editor:has(> .fp3d-dock-tab) {
        grid-template-columns: var(--fp3d-dock-w, 0px) minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
        height: 100%;
        overflow: hidden;
      }
      .h3d-editor:has(> .fp3d-dock-wide) {
        --fp3d-dock-w: clamp(400px, 34%, 490px);
      }
      .h3d-editor:has(> .fp3d-dock-narrow) {
        --fp3d-dock-w: clamp(190px, 24%, 230px);
      }
      .h3d-editor:has(> .fp3d-dock-tab) .fp3d-main,
      .h3d-editor:has(> .fp3d-dock) > .fp3d-main {
        grid-column: 2;
        grid-row: 2;
      }
      .fp3d-dock {
        grid-column: 1;
        grid-row: 2;
        display: flex;
        min-width: 0;
        min-height: 0;
        border-right: 1px solid var(--fp3d-line);
        background: var(--fp3d-chrome-solid);
      }
      .fp3d-dock > .fp3d-lib,
      .fp3d-sheet-lib > .fp3d-lib {
        flex: 1;
        display: flex;
        flex-direction: column;
        min-width: 0;
        min-height: 0;
      }
      .fp3d-lib > h3d-library {
        flex: 1;
      }
      .fp3d-dock .fp3d-placing,
      .fp3d-sheet-lib .fp3d-placing {
        margin: 10px 10px 0;
      }
      .fp3d-dock .fp3d-lib-packs {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        padding: 10px;
      }
      .fp3d-dock-x {
        flex: none;
        width: 40px;
        min-height: 40px;
        display: grid;
        place-items: center;
      }
      .fp3d-dock-tab,
      .fp3d-dock-details {
        grid-column: 2;
        grid-row: 2;
        align-self: start;
        z-index: 8;
        margin: 10px;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 40px;
        border: 1px solid var(--fp3d-line);
        background: var(--fp3d-chrome-solid);
        color: var(--fp3d-text);
        box-shadow: var(--fp3d-shadow);
      }
      .fp3d-dock-tab {
        justify-self: start;
        /* under "Colours" (editor3d/paint.ts) */
        margin: 112px 0 0;
        width: 44px;
        min-height: 44px;
        justify-content: center;
        border-left: 0;
        border-radius: 0 10px 10px 0;
        cursor: pointer;
      }
      .fp3d-dock-details {
        justify-self: end;
      }
      .fp3d-dock-hint {
        grid-column: 2;
        grid-row: 2;
        align-self: end;
        justify-self: center;
        z-index: 7;
        margin: 0 60px 16px;
        padding: 8px 16px;
        border: 1px solid var(--fp3d-line);
        border-radius: 999px;
        background: var(--fp3d-chrome-solid);
        color: var(--fp3d-text);
        font-size: 13.5px;
        text-align: center;
        pointer-events: none;
      }
      :host([data-card]) .fp3d-dock-hint {
        visibility: hidden;
      }
      /* the plan and the house side by side with no room for more: half each, one above the other on a screen held upright;
         the library and the details lie over the plan */
      .h3d-editor.h3d-editor:has(> .fp3d-both-small) {
        --fp3d-dock-w: 0px;
        --fp3d-half: 50%;
        grid-template-columns: 0 minmax(0, 1fr);
      }
      .fp3d-both-small ~ .fp3d-dock,
      .fp3d-both-small ~ .fp3d-dock-tab,
      .fp3d-both-small ~ .fp3d-dock-details {
        grid-column: 2;
        justify-self: start;
      }
      .fp3d-both-small ~ .fp3d-dock {
        z-index: 9;
        width: clamp(190px, 50%, 250px);
        box-shadow: var(--fp3d-shadow);
      }
      .fp3d-both-small ~ .fp3d-dock-tab {
        margin-top: 10px;
      }
      .fp3d-both-small ~ .fp3d-dock-details {
        margin-left: 54px;
      }
      .fp3d-both-small ~ .fp3d-dock ~ .fp3d-dock-details {
        margin-left: calc(clamp(190px, 50%, 250px) + 10px);
      }
      .fp3d-both-small ~ .fp3d-side-overlay {
        left: 0;
        right: auto;
        width: min(var(--fp3d-side-w, 340px), 50%);
        box-shadow: 12px 0 32px rgba(0, 0, 0, 0.45);
      }
      .fp3d-both-small ~ .fp3d-side-overlay .fp3d-side-grip {
        display: none;
      }
      .h3d-editor:has(> .fp3d-both-small) .fp3d-split > :is(.fp3d-canvas-wrap, .fp3d-editor-3d) {
        flex: 1 1 0;
        min-width: 0;
        min-height: 0;
      }
      .h3d-editor:has(> .fp3d-both-small) .fp3d-split-handle {
        flex-basis: 1px;
        pointer-events: none;
      }
      @media (orientation: portrait) {
        .h3d-editor:has(> .fp3d-both-small) .fp3d-split {
          flex-direction: column;
        }
        .fp3d-both-small ~ .fp3d-dock {
          align-self: start;
          height: 50%;
        }
        .fp3d-both-small ~ .fp3d-side-overlay {
          box-sizing: border-box;
          bottom: auto;
          height: calc((100% - var(--fp3d-toolbar-h, 52px)) / 2);
        }
      }
      /* a phone on its side: the plan and the house side by side, the library in a column of its own beside them (#917) */
      @media (orientation: landscape) and (max-height: 500px) {
        .h3d-editor.h3d-editor:has(> .fp3d-both-small) .fp3d-split {
          flex-direction: row;
        }
        .h3d-editor.h3d-editor:has(> .fp3d-both-small):has(> .fp3d-dock) {
          --fp3d-dock-w: 230px;
          grid-template-columns: var(--fp3d-dock-w) minmax(0, 1fr);
        }
        .fp3d-both-small ~ .fp3d-dock {
          grid-column: 1;
          width: auto;
          box-shadow: none;
        }
        .fp3d-both-small ~ .fp3d-dock ~ .fp3d-dock-details {
          margin-left: 10px;
        }
      }
      /* "Details" stands at the top of the plan there: what the editor says goes under it */
      .h3d-editor:has(> .fp3d-both-small):has(> .fp3d-dock-details) .fp3d-canvas-wrap .fp3d-hint.fp3d-say {
        top: 62px;
        bottom: auto;
      }
      /* what is being swapped, over the library */
      .fp3d-swap {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 10px 10px 4px;
        padding: 4px 4px 4px 12px;
        border: 1px solid var(--fp3d-accent);
        border-radius: 10px;
        font-size: 14px;
        font-weight: 600;
      }
      .fp3d-swap > span {
        flex: 1;
        min-width: 0;
      }
      .fp3d-swap > button {
        flex: none;
        display: grid;
        place-items: center;
        width: 40px;
        min-height: 40px;
      }
      /* the camera buttons of the 3D house, for a mouse (editor3d/pad.ts) */
      .fp3d-pad {
        --fp3d-nav-btn: 32px;
        position: absolute;
        right: 12px;
        bottom: 12px;
        z-index: 3;
        display: grid;
        justify-items: end;
        gap: 6px;
      }
      .fp3d-pad > h3d-view-nav {
        order: -1;
      }
      .fp3d-pad-btn {
        display: grid;
        place-items: center;
        width: 40px;
        height: 40px;
        padding: 0;
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
        background: var(--fp3d-chrome-solid);
        color: var(--fp3d-text);
        box-shadow: var(--fp3d-shadow);
        cursor: pointer;
      }
      .fp3d-house:has(.fp3d-paint[data-on]) ~ .fp3d-pad {
        display: none;
      }
      @media (pointer: coarse) {
        /* (the toolbar is higher with buttons for a finger) */
        .h3d-editor:not(.fp3d-phone) {
          --fp3d-toolbar-h: 63px;
        }
        .fp3d-hint-help {
          min-height: 40px;
        }
        .fp3d-dock-x,
        .fp3d-dock-details {
          min-width: 44px;
          min-height: 44px;
        }
      }
      /* the library in a phone's sheet: its search right under the grab bar, the cards in one row at half height */
      .fp3d-sheeted > .fp3d-sheet-lib[data-sheet="half"] {
        height: auto;
      }
      /* a card is on its way into the house: the sheet makes room */
      :host([data-card]) .fp3d-sheet {
        transform: translateY(100%);
        opacity: 0;
        transition: transform 0.18s ease, opacity 0.18s ease;
        pointer-events: none;
      }
      @media (prefers-reduced-motion: reduce) {
        :host([data-card]) .fp3d-sheet {
          transition: none;
        }
      }
`;
