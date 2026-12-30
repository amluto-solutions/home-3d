// The writing direction of our texts inside a page of Home Assistant (#770). Home Assistant turns its page for Hebrew,
// Arabic, Persian and Urdu; English texts in a turned page read "W 180" and "?What's going on". No texts and no imports
// here, so every bundle can carry it.
// (after a proposal by rril for NeonPlan 3D, MIT)

/** Languages written from right to left. */
const RTL = /^(?:ar|he|iw|fa|ur|ps|sd|ug|yi|dv|ckb)\b/i;

/** The language the page's texts are in, for our dialogs outside the panel; every bundle has its own copy of this module. */
const page = globalThis as { __home3dShown?: string };

/** The direction a language is written in. */
export const directionOf = (lang: string): "rtl" | "ltr" => (RTL.test(lang) ? "rtl" : "ltr");

/** Gives an element the `lang` of the texts it shows and their direction; without a language, those of the panel or card on the page. */
export function markLanguage(el: HTMLElement, lang: string = page.__home3dShown ?? "en"): void {
  page.__home3dShown = lang;
  const dir = directionOf(lang);
  if (el.getAttribute("lang") !== lang) el.setAttribute("lang", lang);
  if (el.getAttribute("dir") !== dir) el.setAttribute("dir", dir);
}

/**
 * A name to put between other words. One with Hebrew or Arabic letters goes between two invisible marks: it keeps its own
 * order and does not move the numbers and signs beside it. Only for what is shown, never for what is kept or compared.
 */
export function iso(name: string): string {
  return /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/.test(name) ? `\u2068${name}\u2069` : name;
}
