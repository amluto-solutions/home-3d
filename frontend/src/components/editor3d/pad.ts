// The camera buttons of the 3D editor (#907): a mouse alone has no two fingers, so it gets a small pad in the bottom right
// corner, behind a button and shut until it is asked for (remembered on this device). A touch screen has none: its
// fingers turn, move and zoom the house, and its picture is small. The cross-hair in the middle of the picture is what
// the camera turns about; it shows while the pad is under the mouse or has the focus.

import { html, nothing, svg } from "lit";
import { getPref, setPref } from "../../device-prefs.ts";
import type { NavAction } from "../view-nav.ts";
import "../view-nav.ts";
import type { Fp3dEditor } from "../editor.ts";
import { uiIcon } from "../../ui-icons.ts";

const PREF = "editorPad";
const ARROWS = svg`<svg class="fp3d-ui-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/></svg>`;

interface Pad {
  open: boolean;
  used: boolean;
}
const pads = new WeakMap<object, Pad>();
function padOf(ed: Fp3dEditor): Pad {
  let p = pads.get(ed);
  if (!p) pads.set(ed, (p = { open: getPref(PREF) === "1", used: false }));
  return p;
}

/** A mouse (or a trackpad) is what this device is worked with. */
export const hasMouse = (): boolean => typeof matchMedia === "function" && matchMedia("(pointer: fine)").matches;

/** The cross-hair shows. */
export const padUsed = (ed: Fp3dEditor): boolean => padOf(ed).used && padOf(ed).open && hasMouse();

export function renderPad(ed: Fp3dEditor) {
  if (!hasMouse()) return nothing;
  const p = padOf(ed);
  const set = (next: Partial<Pad>) => {
    Object.assign(p, next);
    if (next.open !== undefined) setPref(PREF, next.open ? "1" : "0");
    ed.requestUpdate();
  };
  const name = ed.t("nav_view_label");
  if (!p.open) return html`<div class="fp3d-pad"><button class="fp3d-pad-btn" aria-label=${name} title=${name} aria-expanded="false" @click=${() => set({ open: true })}>${ARROWS}</button></div>`;
  const use = (used: boolean) => () => p.used !== used && set({ used });
  return html`<div class="fp3d-pad" @pointerenter=${use(true)} @pointerleave=${use(false)} @focusin=${use(true)} @focusout=${use(false)}>
    <button class="fp3d-pad-btn" aria-label="${name}: ${ed.t("close")}" title=${ed.t("close")} aria-expanded="true" @click=${() => set({ open: false, used: false })}>${uiIcon("x")}</button>
    <h3d-view-nav .turn=${true} .t=${(k: string) => ed.t(k as never)} @nav=${(e: CustomEvent<NavAction>) => (e.stopPropagation(), (ed.viewer3d as { navigate(act: NavAction): void } | null)?.navigate(e.detail))}></h3d-view-nav>
  </div>`;
}
