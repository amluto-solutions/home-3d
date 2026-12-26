// The saved views' editor tools (#620): save the view as it stands, rename, delete. A chunk of its own (view3d.ts
// imports it on the first tap of a tool), so a wall tablet that only shows the buttons never loads it.

import { askConfirm, askText, tell } from "../ask.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { zonesOf, uid, type Building, type StartView } from "../model.ts";
import { freeViewName, MAX_VIEWS, newView, removeView, renameView, viewsOf, type SavedView, type ViewLayers } from "../saved-views.ts";
import type { HomeAssistant } from "../types.ts";
import { offerUndo } from "../undo-bar.ts";

/** What the tools need of the 3D view. */
export interface ViewToolsHost {
  hass: HomeAssistant | undefined;
  building: Building | null;
  /** The view: the message takes its colours. */
  from?: Element;
  /** What the screen shows now (null: no camera yet). */
  now(): { camera: StartView; floorId: string | null; roomId: string | null; style: string | null; layers: ViewLayers } | null;
  /** Changes the plan and saves it (the view's own way, as for every other change of the plan). */
  change(change: (b: Building) => void): void;
}

const tr = (h: ViewToolsHost, k: I18nKey, vars?: Record<string, string | number>) => translate(h.hass, k, vars);

/** Saves the view as it stands under a name: camera, floor, room, a style set from outside and the layers. */
export async function saveView(h: ViewToolsHost): Promise<void> {
  const b = h.building;
  const now = h.now();
  if (!b || !now) return;
  if (viewsOf(b).length >= MAX_VIEWS) return tell(tr(h, "view_full", { n: MAX_VIEWS }), { ok: tr(h, "ask_ok") });
  const floor = b.floors.find((f) => f.id === now.floorId);
  const room = floor && now.roomId ? zonesOf(floor).find((r) => r.id === now.roomId) : undefined;
  const suggested = freeViewName(viewsOf(b), room?.name ?? (b.floors.length > 1 ? floor?.name : undefined) ?? tr(h, "view_default_name"));
  const name = await askText(tr(h, "view_save_ask"), suggested, { ok: tr(h, "view_save_ok"), cancel: tr(h, "cancel") });
  if (!name) return;
  const free = freeViewName(viewsOf(b), name);
  h.change((next) => {
    const views = viewsOf(next);
    if (views.length < MAX_VIEWS) next.settings.views = [...views, newView(uid("view"), freeViewName(views, name), now)];
  });
  offerUndo({ text: tr(h, "view_kept", { name: free }), from: h.from });
}

/** Renames a view (a name taken by another view gets a number). */
export async function renameSaved(h: ViewToolsHost, v: SavedView): Promise<void> {
  const name = await askText(tr(h, "view_rename_ask"), v.name, { ok: tr(h, "view_rename"), cancel: tr(h, "cancel") });
  if (!name || name === v.name) return;
  h.change((next) => {
    const views = viewsOf(next);
    next.settings.views = renameView(views, v.id, freeViewName(views.filter((x) => x.id !== v.id), name));
  });
}

/** Deletes a view after asking; a home that opened with it opens as before. */
export async function deleteSaved(h: ViewToolsHost, v: SavedView): Promise<void> {
  const ok = await askConfirm(tr(h, "view_delete_confirm", { name: v.name }), { ok: tr(h, "delete"), cancel: tr(h, "cancel"), danger: true });
  if (!ok) return;
  h.change((next) => {
    next.settings.views = removeView(viewsOf(next), v.id);
    if (next.settings.start_saved_view === v.id) next.settings.start_saved_view = null;
  });
}
