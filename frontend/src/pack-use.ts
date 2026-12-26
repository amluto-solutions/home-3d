// "Use it": this device shows a style or a language that is here from now on, the same choice as in Settings. It says
// what was chosen before, so that one press goes back (#837).

import { html, nothing, type LitElement } from "lit";
import { writeKey } from "./device-prefs.ts";
import { LANGUAGE_PREF, languageCode, loadTexts, setChosenLanguage, translate } from "./i18n-core.ts";
import type { HomeAssistant } from "./types.ts";

const PREF = { style: "home3d.theme", language: LANGUAGE_PREF } as const;

/** One style (its stored id) or one language (its code). */
export interface Use {
  kind: keyof typeof PREF;
  id: string;
}

/** What "Undo" goes back to. */
export interface Used extends Use {
  before: string | null;
}

function chosen(kind: Use["kind"]): string | null {
  try {
    return localStorage.getItem(PREF[kind]);
  } catch {
    // storage unavailable (private mode)
    return null;
  }
}

/** Whether this device shows it now. */
export const isUsed = ({ kind, id }: Use, hass: HomeAssistant | undefined): boolean => id === (kind === "language" ? (languageCode(hass?.language) ?? "en") : chosen(kind));

async function choose(kind: Use["kind"], value: string | null, from: EventTarget, hass: HomeAssistant | undefined): Promise<void> {
  // the texts come first: a page without them would be empty for a moment
  if (kind === "language" && value) await loadTexts(value, hass);
  writeKey(PREF[kind], value);
  if (kind === "language") setChosenLanguage(value);
  from.dispatchEvent(new CustomEvent("view-change", { detail: { id: kind === "style" ? "theme" : "language" }, bubbles: true, composed: true }));
}

/** A list with "Use it" in its rows. `_used` is a state of it. */
export interface UseHost extends LitElement {
  hass: HomeAssistant | undefined;
  /** What "Use it" changed here last: "Undo" goes back. */
  _used: Used | null;
}

/** This device shows it from now on. */
export async function useHere(host: UseHost, use: Use): Promise<void> {
  const before = chosen(use.kind);
  await choose(use.kind, use.id, host, host.hass);
  host._used = { ...use, before };
  // the pressed button is gone: a keyboard goes on at "Undo"
  void host.updateComplete?.then(() => host.renderRoot?.querySelector?.<HTMLElement>(".undo")?.focus({ preventScroll: true }));
}

/** Back to what was chosen before. */
export async function undoUse(host: UseHost): Promise<void> {
  const used = host._used;
  if (!used) return;
  host._used = null;
  await choose(used.kind, used.before, host, host.hass);
  host.requestUpdate();
}

/** The button of one style or language, or that it is in use. */
export function renderUse(host: UseHost, use: Use, name: string) {
  const button = (key: "pb_use" | "undo", cls: string, go: () => void) => html`<button class="fp3d-btn ${cls}" aria-label=${`${translate(host.hass, key)}: ${name}`} @click=${go}>${translate(host.hass, key)}</button>`;
  if (!isUsed(use, host.hass)) return button("pb_use", "go", () => void useHere(host, use));
  const undo = host._used?.kind === use.kind && host._used.id === use.id;
  return html`<span class="state" role="status">✓ ${translate(host.hass, "pb_used")}</span>${undo ? button("undo", "undo", () => void undoUse(host)) : nothing}`;
}
