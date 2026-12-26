// The editor's '?' help (#95): the shortcuts and the marks of the plan. In the editor's lazy chunk (lazy-parts.ts): only
// somebody who asks for help draws it.

import { html, nothing, svg } from "lit";
import { modalFocus } from "../../dialog-focus.ts";
import { touchOnly } from "../../editor-hint.ts";
import { ISSUES_URL, LEGEND, SHORTCUTS } from "../../help.ts";
import { onVeil } from "../../veil.ts";
import type { Fp3dEditor } from "../editor.ts";

export function helpView(ed: Fp3dEditor) {
  const close = () => (ed._help = false);
  const mark = (m: (typeof LEGEND)[number]["mark"]) => {
    const shape =
      m === "swing"
        ? svg`<path class="fp3d-help-swing" d="M4 22L4 4A18 18 0 0 1 22 22" />`
        : m === "track"
          ? svg`<path class="fp3d-help-track" d="M4 20L4 4M22 20L22 4" />`
          : m === "guide"
            ? svg`<line class="fp3d-guide" x1="2" y1="13" x2="24" y2="13" />`
            : m === "snap"
              ? svg`<circle class="fp3d-snap" cx="13" cy="13" r="8" />`
              : m === "ghost"
                ? svg`<rect class="fp3d-ghost" x="3" y="5" width="20" height="16" />`
                : svg`<rect class="fp3d-help-sel" x="3" y="5" width="20" height="16" rx="2" />`;
    return html`<svg class="fp3d-help-mark" viewBox="0 0 26 26" aria-hidden="true">${shape}</svg>`;
  };
  return html`<div class="fp3d-dialog-veil" @click=${(e: Event) => onVeil(e) && close()}>
    <div class="fp3d-dialog fp3d-help-overlay" role="dialog" aria-modal="true" aria-label=${ed.t("help_overlay_title")} tabindex="-1" ${modalFocus()}>
      <div class="fp3d-dialog-head">
        <h3>${ed.t("help_overlay_title")}</h3>
        <button class="fp3d-btn" aria-label=${ed.t("close")} @click=${close}>✕</button>
      </div>
      <div class="fp3d-dialog-body">
        ${touchOnly()
          ? nothing
          : html`<h4>${ed.t("help_shortcuts")}</h4>
              <dl class="fp3d-help-keys">
                ${SHORTCUTS.map((k) => html`<dt>${k.keys.map((key, i) => html`${i ? " / " : ""}<kbd>${key}</kbd>`)}</dt><dd>${ed.t(k.text)}</dd>`)}
              </dl>`}
        <h4>${ed.t("help_legend")}</h4>
        <ul class="fp3d-help-legend">
          ${LEGEND.map((l) => html`<li>${mark(l.mark)}<span>${ed.t(l.text)}</span></li>`)}
        </ul>
        <h4>${ed.t("help_title")}</h4>
        <p class="fp3d-sub">${ed.t("help_hint")}</p>
        <a class="fp3d-btn" href=${ISSUES_URL} target="_blank" rel="noopener">🐞 ${ed.t("help_issue")}</a>
      </div>
    </div>
  </div>`;
}
