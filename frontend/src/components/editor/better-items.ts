// "3 items fit better from the pack Hobby & fitness" (#732): one line under the message of a finished import. "Add pack"
// opens the preview of these packs; once they are here, "Use them" puts the better items in place, as one undo step.

import { html, nothing } from "lit";
import type { BetterItem } from "../../import/better-away.ts";
import { retypePatch } from "../../item-panel.ts";
import { packInfo } from "../../packs.ts";
import type { Fp3dEditor } from "../editor.ts";

/** Of the last import, by editor: the items that a pack that is not installed has a better match for. */
const better = new WeakMap<Fp3dEditor, BetterItem[]>();

export function setBetter(ed: Fp3dEditor, items: BetterItem[]): void {
  better.set(ed, items);
  ed.requestUpdate();
}

/** The items still in the plan, those whose pack is here first asked about. */
export function renderBetter(ed: Fp3dEditor) {
  const all = better.get(ed) ?? [];
  if (!all.length || !ed.isEditor) return nothing;
  const placed = new Set(ed._doc.floors.flatMap((f) => f.furniture.map((m) => m.id)));
  const items = all.filter((i) => placed.has(i.id));
  if (!items.length) return nothing;
  const here = items.filter((i) => packInfo(i.type));
  const shown = here.length ? here : items;
  const packs = [...new Map(shown.map((i) => [i.pack, i.packName]))];
  const n = shown.length;
  const names = packs.map(([, name]) => name).join(", ");
  return html`<div class="fp3d-better" role="status">
    <span>${ed.t(here.length ? (n === 1 ? "better_here_one" : "better_here") : n === 1 ? "better_away_one" : "better_away", { n, packs: names })}</span>
    ${here.length
      ? html`<button class="fp3d-btn fp3d-primary" @click=${() => useBetter(ed, here)}>${ed.t("better_use")}</button>`
      : html`<button class="fp3d-btn fp3d-primary" @click=${() => ed.showPacks(packs.map(([id]) => id))}>${packs.length === 1 ? ed.t("box_add_pack") : ed.t("left_add", { n: packs.length })}</button>`}
    <button class="fp3d-btn" @click=${() => setBetter(ed, here.length ? all.filter((i) => !here.includes(i)) : [])}>${ed.t("left_later")}</button>
  </div>`;
}

/** The better items in the places of those the import took. */
export function useBetter(ed: Fp3dEditor, items: BetterItem[]): void {
  const types = new Map(items.map((i) => [i.id, i.type]));
  ed.change((doc) => {
    for (const f of doc.floors.flatMap((floor) => floor.furniture)) {
      const type = types.get(f.id);
      // it is that thing now: the name the import gave an unknown item goes, a turned-around twin too
      if (type) Object.assign(f, retypePatch(f, type), { name: undefined, mirror: undefined });
    }
  });
  setBetter(ed, (better.get(ed) ?? []).filter((i) => !types.has(i.id)));
}
