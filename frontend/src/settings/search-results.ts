// The list of hits of the Settings search (#286, #302), a chunk of its own that loads at the search box's first use, with the
// search words: the page's first open has no room for what nobody has asked for yet. The page lends its html, icons and rows.

import type { html as Html, TemplateResult } from "lit";
import type { ExtensionEntry, extensionHits } from "./extensions-index.ts";
import type { Section, Setting, TextKey } from "./registry.ts";

/** What the page lends to the list. */
export interface ResultsPage {
  html: typeof Html;
  icon: (name: string, small?: boolean) => TemplateResult;
  tr: (key: TextKey, vars?: Record<string, string | number>) => string;
  section: (s: Setting) => Section;
  /** Whose a hit is, in words. */
  whose: (s: Setting) => TextKey | null;
  row: (s: Setting, index: number, whose: boolean) => unknown;
  extensionHits: typeof extensionHits | undefined;
  back: () => void;
  open: (section: Section["id"]) => void;
  /** To a place outside Settings; null: the Extensions tab. */
  toPlace: (e: ExtensionEntry | null) => void;
}

/** The hits as cards, one per run of one section, and what the search found outside Settings: after them, or before when it fits better (`first`). */
export function searchResults(p: ResultsPage, query: string, hits: Setting[], ext: ExtensionEntry[], cursor: number, first = false): TemplateResult {
  const { html, icon, tr } = p;
  const runs: Setting[][] = [];
  for (const s of hits) (runs.at(-1)?.[0].section === s.section ? runs.at(-1)! : (runs[runs.length] = [])).push(s);
  const groups: ExtensionEntry[][] = [];
  for (const e of ext) (groups.at(-1)?.[0].at === e.at && groups.length ? groups.at(-1)! : (groups[groups.length] = [])).push(e);
  let i = first ? ext.length : 0;
  let j = first ? 0 : hits.length;
  const n = hits.length + ext.length;
  const places = groups.map((list) => {
    const at = j;
    j += list.length;
    return p.extensionHits?.(list, { html, first: at, cursor, tr: (k) => tr(k as TextKey), icon: icon(list[0].at === "editor" ? "sliders" : list[0].at ? "cube" : "package", true), open: p.toPlace });
  });
  return html`<button class="st-back" @click=${p.back}>${icon("back", true)} ${tr("st_back")}</button>
    <div class="st-title" role="status"><h2>${n ? tr(n === 1 ? "st_results_one" : "st_results", { n, q: query }) : tr("st_search_none", { q: query })}</h2></div>
    <div id="st-hits">
      ${first ? places : null}
      ${runs.map((list) => {
        const sec = p.section(list[0]);
        return html`<section class="st-card">
          <h3><button class="st-link" @click=${() => p.open(sec.id)}>${icon(sec.icon, true)} ${tr(sec.title)} ›</button></h3>
          ${
            // whose a hit is, said once per run of the same answer (#254), not on every row
            list.map((s, k) => p.row(s, i++, !k || p.whose(s) !== p.whose(list[k - 1])))
          }
        </section>`;
      })}
      ${first ? null : places}
    </div>`;
}
