// "3 items fit better from the pack Hobby & fitness" (#732): one line under the message of a finished import. "Add pack"
// opens the preview of these packs; once they are here, "Use them" puts the better items in place, as one undo step.

import { html, nothing } from "lit";
import type { BetterItem, SwapItem } from "../../import/better-away.ts";
import { retypePatch } from "../../item-panel.ts";
import { packInfo } from "../../packs.ts";
import { furnitureName } from "../../furniture-names.ts";
import type { Fp3dEditor } from "../editor.ts";

/** Of the last import, by editor: the items that a pack that is not installed has a better match for. */
const better = new WeakMap<Fp3dEditor, BetterItem[]>();

export function setBetter(ed: Fp3dEditor, items: BetterItem[]): void {
  better.set(ed, items);
  ed.requestUpdate();
}

/** Of the last import, by editor: the items that became the nearest of ours (#951), and the one looked at (-1: none yet). */
const swapped = new WeakMap<Fp3dEditor, { items: SwapItem[]; at: number }>();

export function setSwaps(ed: Fp3dEditor, items: SwapItem[], at = -1): void {
  if (items.length) swapped.set(ed, { items, at });
  else swapped.delete(ed);
  ed.requestUpdate();
}

/** "14 items were swapped": one after the other they are chosen in the plan, with what they were. */
function renderSwapped(ed: Fp3dEditor) {
  const all = swapped.get(ed);
  if (!all || !ed.isEditor) return nothing;
  const floors = ed._doc.floors;
  const items = all.items.filter((i) => floors.some((f) => f.furniture.some((m) => m.id === i.id)));
  if (!items.length) return nothing;
  const n = items.length;
  const at = Math.min(all.at, n - 1);
  const show = (i: number) => {
    const floor = floors.find((f) => f.furniture.some((m) => m.id === items[i]!.id))!;
    if (ed._floorId !== floor.id) ed._floorId = floor.id;
    ed.selectItem("furniture", items[i]!.id);
    setSwaps(ed, items, i);
    // once the floor is drawn it comes into view
    const { x, z, w, d, h } = floor.furniture.find((m) => m.id === items[i]!.id)!;
    void ed.updateComplete.then(() => {
      if (!ed.planHidden()) ed.showPoint(x, z);
      ed.house3d?.showSpot([x, z], 2.6 * Math.max(w, d, h));
    });
  };
  const now = at < 0 ? null : floors.flatMap((f) => f.furniture).find((m) => m.id === items[at]!.id)!;
  return html`<div class="fp3d-better" role="status">
    <span>${now ? ed.t("swaps_at", { i: at + 1, n, from: items[at]!.from, to: furnitureName(ed.hass, now.type) }) : ed.t(n === 1 ? "swaps_line_one" : "swaps_line", { n })}</span>
    ${at > 0 ? html`<button class="fp3d-btn" @click=${() => show(at - 1)}>${ed.t("previous")}</button>` : nothing}
    ${at < n - 1 ? html`<button class="fp3d-btn fp3d-primary" @click=${() => show(at + 1)}>${ed.t(at < 0 ? "swaps_check" : "next")}</button>` : nothing}
    <button class="fp3d-btn" @click=${() => setSwaps(ed, [])}>${ed.t(at < 0 ? "left_later" : "done")}</button>
  </div>`;
}

/** The items still in the plan, those whose pack is here first asked about. */
export function renderBetter(ed: Fp3dEditor) {
  const all = better.get(ed) ?? [];
  if (!all.length || !ed.isEditor) return renderSwapped(ed);
  const placed = new Set(ed._doc.floors.flatMap((f) => f.furniture.map((m) => m.id)));
  const items = all.filter((i) => placed.has(i.id));
  if (!items.length) return renderSwapped(ed);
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
